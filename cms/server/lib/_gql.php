<?php
// GraphQL gatekeeper for the GitHub proxy (issue #117). Parses a request with a real tokenizer and checks the tree against an
// allowlist of exactly the fields and arguments Sveltia CMS 5.8.0 uses for the editorial workflow. Deny by default: an unknown
// field, argument, directive, fragment, subscription, second operation or a variable that points at another repository is refused.
// Returns a fixed event code on refusal; the query text is never logged or echoed.
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

const SC_GQL_MAX_QUERY = 600000;
const SC_GQL_MAX_NODES = 30000;
const SC_GQL_MAX_DEPTH = 14;
const SC_GQL_MAX_ROOT_ALIASES = 700;

final class SC_GqlDeny extends RuntimeException
{
}

function sc_gql_deny(string $code): never
{
    throw new SC_GqlDeny($code);
}

// ---- tokenizer -------------------------------------------------------------------------------------------------------

/** @return list<array{0:string,1:string}> tokens as [kind, text]; kinds: punct, name, int, float, string */
function sc_gql_tokens(string $src): array
{
    $t = [];
    $i = 0;
    $n = strlen($src);
    while ($i < $n) {
        $c = $src[$i];
        if ($c === ' ' || $c === "\t" || $c === "\n" || $c === "\r" || $c === ',') {
            $i++;
        } elseif ($c === '#') {
            while ($i < $n && $src[$i] !== "\n" && $src[$i] !== "\r") {
                $i++;
            }
        } elseif (str_contains('!$():=@[]{|}&', $c)) {
            $t[] = ['punct', $c];
            $i++;
        } elseif ($c === '.') {
            if (substr($src, $i, 3) !== '...') {
                sc_gql_deny('gql_bad_token');
            }
            $t[] = ['punct', '...'];
            $i += 3;
        } elseif (ctype_alpha($c) || $c === '_') {
            $s = $i;
            while ($i < $n && (ctype_alnum($src[$i]) || $src[$i] === '_')) {
                $i++;
            }
            $t[] = ['name', substr($src, $s, $i - $s)];
        } elseif (ctype_digit($c) || $c === '-') {
            $s = $i;
            $i++;
            $float = false;
            while ($i < $n && (ctype_digit($src[$i]) || $src[$i] === '.' || $src[$i] === 'e' || $src[$i] === 'E' || $src[$i] === '+' || $src[$i] === '-')) {
                $float = $float || !ctype_digit($src[$i]);
                $i++;
            }
            $t[] = [$float ? 'float' : 'int', substr($src, $s, $i - $s)];
        } elseif ($c === '"') {
            if (substr($src, $i, 3) === '"""') {
                sc_gql_deny('gql_block_string');
            }
            $i++;
            $out = '';
            while (true) {
                if ($i >= $n) {
                    sc_gql_deny('gql_unterminated_string');
                }
                $d = $src[$i];
                if ($d === '"') {
                    $i++;
                    break;
                }
                if ($d === "\n" || $d === "\r") {
                    sc_gql_deny('gql_unterminated_string');
                }
                if ($d === '\\') {
                    $e = $src[$i + 1] ?? '';
                    $map = ['"' => '"', '\\' => '\\', '/' => '/', 'b' => "\x08", 'f' => "\x0c", 'n' => "\n", 'r' => "\r", 't' => "\t"];
                    if (isset($map[$e])) {
                        $out .= $map[$e];
                        $i += 2;
                    } elseif ($e === 'u') {
                        $hex = substr($src, $i + 2, 4);
                        if (preg_match('/^[0-9a-fA-F]{4}$/', $hex) !== 1) {
                            sc_gql_deny('gql_bad_escape');
                        }
                        $out .= json_decode('"\\u' . $hex . '"') ?? '';
                        $i += 6;
                    } else {
                        sc_gql_deny('gql_bad_escape');
                    }
                } else {
                    $out .= $d;
                    $i++;
                }
            }
            $t[] = ['string', $out];
        } else {
            sc_gql_deny('gql_bad_token');
        }
    }
    return $t;
}

// ---- parser ----------------------------------------------------------------------------------------------------------

final class SC_GqlParser
{
    private int $p = 0;
    public int $nodes = 0;

    /** @param list<array{0:string,1:string}> $t */
    public function __construct(private array $t)
    {
    }

    private function peek(): array
    {
        return $this->t[$this->p] ?? ['eof', ''];
    }

    private function next(): array
    {
        $x = $this->peek();
        $this->p++;
        return $x;
    }

    private function isPunct(string $c): bool
    {
        $x = $this->peek();
        return $x[0] === 'punct' && $x[1] === $c;
    }

    private function expectPunct(string $c): void
    {
        if (!$this->isPunct($c)) {
            sc_gql_deny('gql_syntax');
        }
        $this->p++;
    }

    private function name(): string
    {
        $x = $this->next();
        if ($x[0] !== 'name') {
            sc_gql_deny('gql_syntax');
        }
        return $x[1];
    }

    public function document(): array
    {
        $op = 'query';
        $name = null;
        $vars = [];
        $x = $this->peek();
        if ($x[0] === 'name') {
            $kw = $this->name();
            if ($kw === 'fragment') {
                sc_gql_deny('gql_fragment_definition');
            }
            if ($kw === 'subscription') {
                sc_gql_deny('gql_subscription');
            }
            if ($kw !== 'query' && $kw !== 'mutation') {
                sc_gql_deny('gql_syntax');
            }
            $op = $kw;
            if ($this->peek()[0] === 'name') {
                $name = $this->name();
            }
            if ($this->isPunct('(')) {
                $vars = $this->variableDefinitions();
            }
        }
        if ($this->isPunct('@')) {
            sc_gql_deny('gql_directive');
        }
        $sel = $this->selectionSet(1);
        if ($this->peek()[0] !== 'eof') {
            sc_gql_deny('gql_multiple_definitions');
        }
        return ['op' => $op, 'name' => $name, 'vars' => $vars, 'sel' => $sel];
    }

    private function variableDefinitions(): array
    {
        $vars = [];
        $this->expectPunct('(');
        while (!$this->isPunct(')')) {
            $this->expectPunct('$');
            $n = $this->name();
            $this->expectPunct(':');
            $type = $this->typeRef();
            if ($this->isPunct('=')) {
                sc_gql_deny('gql_variable_default');
            }
            if ($this->isPunct('@')) {
                sc_gql_deny('gql_directive');
            }
            $vars[$n] = $type;
            if (count($vars) > 32) {
                sc_gql_deny('gql_too_many_variables');
            }
        }
        $this->expectPunct(')');
        return $vars;
    }

    private function typeRef(): string
    {
        if ($this->isPunct('[')) {
            sc_gql_deny('gql_list_variable');
        }
        $n = $this->name();
        if ($this->isPunct('!')) {
            $this->p++;
            $n .= '!';
        }
        return $n;
    }

    private function selectionSet(int $depth): array
    {
        if ($depth > SC_GQL_MAX_DEPTH) {
            sc_gql_deny('gql_too_deep');
        }
        $this->expectPunct('{');
        $out = [];
        while (!$this->isPunct('}')) {
            if (++$this->nodes > SC_GQL_MAX_NODES) {
                sc_gql_deny('gql_too_large');
            }
            if ($this->isPunct('...')) {
                $this->p++;
                $x = $this->peek();
                if ($x[0] !== 'name' || $x[1] !== 'on') {
                    sc_gql_deny('gql_fragment_spread');
                }
                $this->p++;
                $type = $this->name();
                if ($this->isPunct('@')) {
                    sc_gql_deny('gql_directive');
                }
                $out[] = ['k' => 'inline', 'type' => $type, 'sel' => $this->selectionSet($depth + 1)];
                continue;
            }
            $first = $this->name();
            $alias = null;
            $field = $first;
            if ($this->isPunct(':')) {
                $this->p++;
                $alias = $first;
                $field = $this->name();
            }
            $args = [];
            if ($this->isPunct('(')) {
                $args = $this->arguments();
            }
            if ($this->isPunct('@')) {
                sc_gql_deny('gql_directive');
            }
            $sel = $this->isPunct('{') ? $this->selectionSet($depth + 1) : null;
            $out[] = ['k' => 'field', 'alias' => $alias, 'name' => $field, 'args' => $args, 'sel' => $sel];
        }
        $this->expectPunct('}');
        if ($out === []) {
            sc_gql_deny('gql_empty_selection');
        }
        return $out;
    }

    private function arguments(): array
    {
        $this->expectPunct('(');
        $args = [];
        while (!$this->isPunct(')')) {
            $n = $this->name();
            $this->expectPunct(':');
            if (array_key_exists($n, $args)) {
                sc_gql_deny('gql_duplicate_argument');
            }
            $args[$n] = $this->value(0);
        }
        $this->expectPunct(')');
        return $args;
    }

    private function value(int $depth): array
    {
        if ($depth > 6 || ++$this->nodes > SC_GQL_MAX_NODES) {
            sc_gql_deny('gql_too_large');
        }
        $x = $this->next();
        if ($x[0] === 'punct' && $x[1] === '$') {
            return ['k' => 'var', 'v' => $this->name()];
        }
        if ($x[0] === 'string') {
            return ['k' => 'str', 'v' => $x[1]];
        }
        if ($x[0] === 'int') {
            return ['k' => 'int', 'v' => (int) $x[1]];
        }
        if ($x[0] === 'float') {
            sc_gql_deny('gql_float');
        }
        if ($x[0] === 'name') {
            return match ($x[1]) {
                'true', 'false' => ['k' => 'bool', 'v' => $x[1] === 'true'],
                'null' => ['k' => 'null'],
                default => ['k' => 'enum', 'v' => $x[1]],
            };
        }
        if ($x[0] === 'punct' && $x[1] === '[') {
            $items = [];
            while (!$this->isPunct(']')) {
                $items[] = $this->value($depth + 1);
                if (count($items) > 100) {
                    sc_gql_deny('gql_too_large');
                }
            }
            $this->p++;
            return ['k' => 'list', 'v' => $items];
        }
        if ($x[0] === 'punct' && $x[1] === '{') {
            $obj = [];
            while (!$this->isPunct('}')) {
                $k = $this->name();
                $this->expectPunct(':');
                $obj[$k] = $this->value($depth + 1);
            }
            $this->p++;
            return ['k' => 'obj', 'v' => $obj];
        }
        sc_gql_deny('gql_syntax');
    }
}

// ---- allowlisted schema ----------------------------------------------------------------------------------------------

/**
 * type => field => null (a scalar) or ['type' => child type, 'args' => allowed argument names].
 * The special key '@on' lists the types an inline fragment may name inside that type.
 */
function sc_gql_schema(): array
{
    $none = [];
    $commitFields = [
        'oid' => null, 'message' => null, 'messageHeadline' => null, 'messageBody' => null, 'committedDate' => null,
        'history' => ['type' => 'CommitConn', 'args' => ['first', 'path']],
        'author' => ['type' => 'GitActor', 'args' => $none],
        'authors' => ['type' => 'GitActorConn', 'args' => ['first']],
        'status' => ['type' => 'Status', 'args' => $none],
        'deployments' => ['type' => 'DeployConn', 'args' => ['last', 'orderBy']],
        'checkSuites' => ['type' => 'CheckSuiteConn', 'args' => ['last']],
        'file' => ['type' => 'File', 'args' => ['path']],
        'statusCheckRollup' => ['type' => 'Rollup', 'args' => $none],
    ];
    return [
        'Query' => ['repository' => ['type' => 'Repository', 'args' => ['owner', 'name']]],
        'Repository' => [
            'id' => null,
            'defaultBranchRef' => ['type' => 'Ref', 'args' => $none],
            'ref' => ['type' => 'Ref', 'args' => ['qualifiedName']],
            'refs' => ['type' => 'RefConn', 'args' => ['refPrefix', 'first']],
            'object' => ['type' => 'GitObject', 'args' => ['expression', 'oid']],
            'pullRequests' => ['type' => 'PRConn', 'args' => ['headRefName', 'baseRefName', 'states', 'first', 'labels', 'orderBy']],
            'pullRequest' => ['type' => 'PR', 'args' => ['number']],
        ],
        'Ref' => [
            'id' => null, 'name' => null,
            'target' => ['type' => 'GitObject', 'args' => $none],
            'refUpdateRule' => ['type' => 'RefRule', 'args' => $none],
        ],
        'RefRule' => ['viewerCanPush' => null],
        'RefConn' => ['nodes' => ['type' => 'Ref', 'args' => $none]],
        'GitObject' => ['oid' => null, '@on' => ['Commit' => 'Commit', 'Blob' => 'Blob']],
        'Commit' => $commitFields,
        'Blob' => ['oid' => null, 'text' => null, 'isTruncated' => null, 'byteSize' => null],
        'CommitConn' => ['nodes' => ['type' => 'Commit', 'args' => $none]],
        'GitActor' => [
            'name' => null, 'email' => null, 'avatarUrl' => null,
            'user' => ['type' => 'User', 'args' => $none],
        ],
        'GitActorConn' => ['nodes' => ['type' => 'GitActor', 'args' => $none]],
        'User' => ['login' => null, 'databaseId' => null, 'id' => null, 'name' => null, 'email' => null, 'avatarUrl' => null],
        'Status' => ['contexts' => ['type' => 'StatusContext', 'args' => $none]],
        'StatusContext' => ['context' => null, 'state' => null, 'targetUrl' => null, 'description' => null],
        'DeployConn' => ['nodes' => ['type' => 'Deploy', 'args' => $none]],
        'Deploy' => ['environment' => null, 'latestStatus' => ['type' => 'DeployStatus', 'args' => $none]],
        'DeployStatus' => ['state' => null, 'environmentUrl' => null, 'description' => null],
        'CheckSuiteConn' => ['nodes' => ['type' => 'CheckSuite', 'args' => $none]],
        'CheckSuite' => ['checkRuns' => ['type' => 'CheckRunConn', 'args' => ['last']]],
        'CheckRunConn' => ['nodes' => ['type' => 'CheckRun', 'args' => $none]],
        'CheckRun' => ['name' => null, 'status' => null, 'conclusion' => null, 'detailsUrl' => null, 'summary' => null],
        'File' => ['oid' => null],
        'Rollup' => ['state' => null],
        'PRConn' => ['nodes' => ['type' => 'PR', 'args' => $none]],
        'PR' => [
            'id' => null, 'number' => null, 'title' => null, 'url' => null, 'body' => null, 'isDraft' => null,
            'isCrossRepository' => null, 'baseRefName' => null, 'createdAt' => null, 'updatedAt' => null,
            'headRefName' => null, 'headRefOid' => null, 'state' => null, 'merged' => null, 'mergeStateStatus' => null,
            'reviewDecision' => null, 'viewerCanEnableAutoMerge' => null,
            'author' => ['type' => 'Actor', 'args' => $none],
            'labels' => ['type' => 'LabelConn', 'args' => ['first']],
            'files' => ['type' => 'PRFileConn', 'args' => ['first']],
            'autoMergeRequest' => ['type' => 'AutoMerge', 'args' => $none],
            'commits' => ['type' => 'PRCommitConn', 'args' => ['last']],
        ],
        'Actor' => ['login' => null, 'avatarUrl' => null, '@on' => ['User' => 'User']],
        'LabelConn' => ['nodes' => ['type' => 'Label', 'args' => $none]],
        'Label' => ['name' => null],
        'PRFileConn' => ['nodes' => ['type' => 'PRFile', 'args' => $none]],
        'PRFile' => ['path' => null, 'changeType' => null],
        'AutoMerge' => ['enabledAt' => null],
        'PRCommitConn' => ['nodes' => ['type' => 'PRCommit', 'args' => $none]],
        'PRCommit' => ['commit' => ['type' => 'Commit', 'args' => $none]],
        'Mutation' => [
            'createCommitOnBranch' => ['type' => 'CommitPayload', 'args' => ['input']],
            'createRef' => ['type' => 'RefPayload', 'args' => ['input']],
            'enablePullRequestAutoMerge' => ['type' => 'MutationAck', 'args' => ['input']],
            'disablePullRequestAutoMerge' => ['type' => 'MutationAck', 'args' => ['input']],
            'convertPullRequestToDraft' => ['type' => 'PRPayload', 'args' => ['input']],
            'markPullRequestReadyForReview' => ['type' => 'PRPayload', 'args' => ['input']],
        ],
        'CommitPayload' => ['clientMutationId' => null, 'commit' => ['type' => 'Commit', 'args' => $none]],
        'RefPayload' => ['clientMutationId' => null, 'ref' => ['type' => 'Ref', 'args' => $none]],
        'PRPayload' => ['clientMutationId' => null, 'pullRequest' => ['type' => 'PR', 'args' => $none]],
        'MutationAck' => ['clientMutationId' => null],
    ];
}

/** The input type each mutation takes, and so the only declared variable type its `$input` may have. */
const SC_GQL_INPUT_TYPES = [
    'createCommitOnBranch' => 'CreateCommitOnBranchInput!',
    'createRef' => 'CreateRefInput!',
    'enablePullRequestAutoMerge' => 'EnablePullRequestAutoMergeInput!',
    'disablePullRequestAutoMerge' => 'DisablePullRequestAutoMergeInput!',
    'convertPullRequestToDraft' => 'ConvertPullRequestToDraftInput!',
    'markPullRequestReadyForReview' => 'MarkPullRequestReadyForReviewInput!',
];

// ---- validation ------------------------------------------------------------------------------------------------------

function sc_gql_plain_string(string $s, int $max = 2048): bool
{
    return strlen($s) <= $max && preg_match('/[\x00-\x08\x0b-\x1f\x7f]/', $s) !== 1;
}

/** Resolves an argument value to a PHP scalar/array using the request's variables, or denies. */
function sc_gql_resolve(array $v, array $vars): mixed
{
    switch ($v['k']) {
        case 'var':
            return $vars[$v['v']] ?? null;
        case 'str':
        case 'int':
        case 'bool':
        case 'enum':
            return $v['v'];
        case 'null':
            return null;
        case 'list':
            return array_map(static fn($x) => sc_gql_resolve($x, $vars), $v['v']);
        default:
            return array_map(static fn($x) => sc_gql_resolve($x, $vars), $v['v']);
    }
}

function sc_gql_check_arg(string $field, string $arg, array $value, array $vars): void
{
    $resolved = sc_gql_resolve($value, $vars);
    if ($field === 'repository') {
        $want = $arg === 'owner' ? sc_cfg('owner') : sc_cfg('repo');
        if ($resolved !== $want) {
            sc_gql_deny('gql_other_repository');
        }
        return;
    }
    if ($arg === 'input') {
        if ($value['k'] !== 'var') {
            sc_gql_deny('gql_literal_input');
        }
        return;
    }
    $check = static function (mixed $x) {
        if (is_string($x)) {
            return sc_gql_plain_string($x);
        }
        if (is_int($x)) {
            return $x >= 0 && $x <= 1000;
        }
        return $x === null || is_bool($x);
    };
    if (is_array($resolved)) {
        $ok = true;
        foreach ($resolved as $k => $x) {
            if (is_array($x)) {
                $ok = false;
            } elseif (!$check($x) || (!is_int($k) && !in_array($k, ['field', 'direction'], true))) {
                $ok = false;
            }
        }
        if (!$ok || count($resolved) > 100) {
            sc_gql_deny('gql_bad_argument');
        }
        return;
    }
    if (!$check($resolved)) {
        sc_gql_deny('gql_bad_argument');
    }
    if ($value['k'] === 'enum' && preg_match('/^[A-Z_]{1,40}$/', (string) $resolved) !== 1) {
        sc_gql_deny('gql_bad_enum');
    }
}

function sc_gql_check_selection(array $sel, string $type, array $schema, array $vars, array $declared, int &$aliases, bool $root): void
{
    if (!isset($schema[$type])) {
        sc_gql_deny('gql_unknown_type');
    }
    foreach ($sel as $item) {
        if ($item['k'] === 'inline') {
            $target = $schema[$type]['@on'][$item['type']] ?? null;
            if ($target === null) {
                sc_gql_deny('gql_fragment_type');
            }
            sc_gql_check_selection($item['sel'], $target, $schema, $vars, $declared, $aliases, false);
            continue;
        }
        $name = $item['name'];
        $known = array_key_exists($name, $schema[$type]);
        $def = $known ? $schema[$type][$name] : false;
        if ($name === '__typename') {
            if ($item['sel'] !== null || $item['args'] !== []) {
                sc_gql_deny('gql_bad_field');
            }
            continue;
        }
        if (!$known || $name === '@on') {
            sc_gql_deny('gql_unknown_field');
        }
        if ($item['alias'] !== null && preg_match('/^[A-Za-z_][A-Za-z0-9_]{0,63}$/', $item['alias']) !== 1) {
            sc_gql_deny('gql_bad_alias');
        }
        if ($root && ++$aliases > SC_GQL_MAX_ROOT_ALIASES) {
            sc_gql_deny('gql_too_many_fields');
        }
        if ($def === null) {
            if ($item['sel'] !== null || $item['args'] !== []) {
                sc_gql_deny('gql_bad_field');
            }
            continue;
        }
        foreach ($item['args'] as $an => $av) {
            if (!in_array($an, $def['args'], true)) {
                sc_gql_deny('gql_unknown_argument');
            }
            if ($av['k'] === 'var' && !isset($declared[$av['v']])) {
                sc_gql_deny('gql_undeclared_variable');
            }
            sc_gql_check_arg($name, $an, $av, $vars);
        }
        if (!is_array($item['sel'])) {
            sc_gql_deny('gql_missing_selection');
        }
        $isRepo = $type === 'Query' && $name === 'repository';
        sc_gql_check_selection($item['sel'], $def['type'], $schema, $vars, $declared, $aliases, $isRepo ? true : false);
    }
}

function sc_gql_git_path_ok(mixed $p): bool
{
    if (!is_string($p) || $p === '' || !sc_gql_plain_string($p, 500) || str_contains($p, '\\') || str_starts_with($p, '/')) {
        return false;
    }
    if (!str_starts_with($p, 'src/content/') && !str_starts_with($p, 'src/assets/media/')) {
        return false;
    }
    foreach (explode('/', $p) as $seg) {
        if ($seg === '' || $seg === '.' || $seg === '..' || str_starts_with($seg, '.git')) {
            return false;
        }
    }
    return true;
}

function sc_gql_branch_ok(mixed $b): bool
{
    return is_string($b) && preg_match('#^cms/[A-Za-z0-9._%/-]{1,200}$#', $b) === 1 && !str_contains($b, '..') && !str_contains($b, '//') && !str_ends_with($b, '/') && !str_ends_with($b, '.lock');
}

function sc_gql_check_mutation_input(string $mutation, mixed $in): void
{
    if (!is_array($in)) {
        sc_gql_deny('gql_bad_input');
    }
    $keys = array_keys($in);
    $only = static function (array $allowed) use ($keys): void {
        foreach ($keys as $k) {
            if (!in_array($k, $allowed, true)) {
                sc_gql_deny('gql_input_key');
            }
        }
    };
    $sha = static fn(mixed $s) => is_string($s) && preg_match('/^[0-9a-f]{40}$/', $s) === 1;
    if ($mutation === 'createCommitOnBranch') {
        $only(['branch', 'expectedHeadOid', 'fileChanges', 'message', 'clientMutationId']);
        $br = $in['branch'] ?? null;
        if (!is_array($br) || array_diff(array_keys($br), ['repositoryNameWithOwner', 'branchName']) !== []) {
            sc_gql_deny('gql_input_branch');
        }
        if (($br['repositoryNameWithOwner'] ?? null) !== sc_cfg('owner') . '/' . sc_cfg('repo')) {
            sc_gql_deny('gql_other_repository');
        }
        if (!sc_gql_branch_ok($br['branchName'] ?? null)) {
            sc_gql_deny('gql_branch_not_allowed');
        }
        if (!$sha($in['expectedHeadOid'] ?? null)) {
            sc_gql_deny('gql_bad_head');
        }
        $fc = $in['fileChanges'] ?? [];
        if (!is_array($fc) || array_diff(array_keys($fc), ['additions', 'deletions']) !== []) {
            sc_gql_deny('gql_input_files');
        }
        foreach (['additions', 'deletions'] as $kind) {
            foreach ($fc[$kind] ?? [] as $f) {
                if (!is_array($f) || !sc_gql_git_path_ok($f['path'] ?? null) || array_diff(array_keys($f), $kind === 'additions' ? ['path', 'contents'] : ['path']) !== []) {
                    sc_gql_deny('gql_path_not_allowed');
                }
                if ($kind === 'additions' && !is_string($f['contents'] ?? null)) {
                    sc_gql_deny('gql_bad_contents');
                }
            }
        }
        $m = $in['message'] ?? null;
        if (!is_array($m) || !is_string($m['headline'] ?? null) || array_diff(array_keys($m), ['headline', 'body']) !== [] || strlen($m['headline']) > 500 || strlen((string) ($m['body'] ?? '')) > 20000) {
            sc_gql_deny('gql_bad_message');
        }
    } elseif ($mutation === 'createRef') {
        $only(['repositoryId', 'name', 'oid', 'clientMutationId']);
        $name = $in['name'] ?? null;
        if (!is_string($name) || !str_starts_with($name, 'refs/heads/') || !sc_gql_branch_ok(substr($name, 11))) {
            sc_gql_deny('gql_branch_not_allowed');
        }
        if (!is_string($in['repositoryId'] ?? null) || preg_match('/^[A-Za-z0-9_=+-]{8,100}$/', $in['repositoryId']) !== 1 || !$sha($in['oid'] ?? null)) {
            sc_gql_deny('gql_bad_ref');
        }
    } else {
        $only(['pullRequestId', 'mergeMethod', 'expectedHeadOid', 'authorEmail', 'commitBody', 'commitHeadline', 'clientMutationId']);
        if (!is_string($in['pullRequestId'] ?? null) || preg_match('/^PR_[A-Za-z0-9_-]{6,80}$/', $in['pullRequestId']) !== 1) {
            sc_gql_deny('gql_bad_pull_request');
        }
        if (isset($in['mergeMethod']) && !in_array($in['mergeMethod'], ['SQUASH', 'MERGE', 'REBASE'], true)) {
            sc_gql_deny('gql_bad_merge_method');
        }
        if (isset($in['expectedHeadOid']) && !$sha($in['expectedHeadOid'])) {
            sc_gql_deny('gql_bad_head');
        }
        foreach (['authorEmail', 'commitBody', 'commitHeadline'] as $k) {
            if (isset($in[$k]) && (!is_string($in[$k]) || strlen($in[$k]) > 5000)) {
                sc_gql_deny('gql_bad_message');
            }
        }
    }
}

/**
 * Validates a decoded GraphQL request body. Returns ['ok'=>true] or ['ok'=>false,'code'=>fixed event code].
 * The accepted request is then forwarded byte for byte by the caller (re-encoded from the validated fields only).
 */
function sc_gql_validate(mixed $body): array
{
    try {
        if (!is_array($body) || array_diff(array_keys($body), ['query', 'variables', 'operationName']) !== [] || !is_string($body['query'] ?? null)) {
            sc_gql_deny('gql_bad_envelope');
        }
        $query = $body['query'];
        if (strlen($query) > SC_GQL_MAX_QUERY) {
            sc_gql_deny('gql_too_large');
        }
        $vars = $body['variables'] ?? [];
        if (!is_array($vars) || ($vars !== [] && array_is_list($vars))) {
            sc_gql_deny('gql_bad_variables');
        }
        $parser = new SC_GqlParser(sc_gql_tokens($query));
        $doc = $parser->document();
        $opName = $body['operationName'] ?? null;
        if ($opName !== null && $opName !== $doc['name']) {
            sc_gql_deny('gql_operation_name');
        }
        foreach ($vars as $k => $v) {
            if (!isset($doc['vars'][$k])) {
                sc_gql_deny('gql_undeclared_variable');
            }
            if (in_array($k, ['owner', 'repo', 'forkOwner', 'forkRepo'], true) && $v !== ($k === 'owner' || $k === 'forkOwner' ? sc_cfg('owner') : sc_cfg('repo'))) {
                sc_gql_deny('gql_other_repository');
            }
        }
        $schema = sc_gql_schema();
        $root = $doc['op'] === 'mutation' ? 'Mutation' : 'Query';
        foreach ($doc['vars'] as $k => $type) {
            $okType = in_array($type, ['String!', 'String', 'Int!', 'ID!'], true) || in_array($type, SC_GQL_INPUT_TYPES, true);
            if (!$okType) {
                sc_gql_deny('gql_variable_type');
            }
        }
        $aliases = 0;
        if ($root === 'Query') {
            // `$owner/$repo` style variables may be declared without being sent (Sveltia sends them); literals are checked in args.
            sc_gql_check_selection($doc['sel'], 'Query', $schema, $vars, $doc['vars'], $aliases, false);
        } else {
            if (count($doc['sel']) !== 1 || $doc['sel'][0]['k'] !== 'field') {
                sc_gql_deny('gql_one_mutation');
            }
            $m = $doc['sel'][0]['name'];
            if (!isset(SC_GQL_INPUT_TYPES[$m])) {
                sc_gql_deny('gql_mutation_not_allowed');
            }
            $arg = $doc['sel'][0]['args']['input'] ?? null;
            if (!is_array($arg) || $arg['k'] !== 'var' || ($doc['vars'][$arg['v']] ?? null) !== SC_GQL_INPUT_TYPES[$m]) {
                sc_gql_deny('gql_input_variable');
            }
            sc_gql_check_selection($doc['sel'], 'Mutation', $schema, $vars, $doc['vars'], $aliases, false);
            sc_gql_check_mutation_input($m, $vars[$arg['v']] ?? null);
        }
        return ['ok' => true];
    } catch (SC_GqlDeny $e) {
        return ['ok' => false, 'code' => $e->getMessage()];
    }
}
