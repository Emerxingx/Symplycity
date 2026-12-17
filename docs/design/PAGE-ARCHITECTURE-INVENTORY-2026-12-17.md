# Page architecture inventory (owner directive "Portal-wide professional page architecture", Dec 17, 2026)

Rule: no single narrow article template for every page. Families: corporate landing, commercial conversion, publisher opportunity, editorial article/category, community directory, city landing, magazine gallery, edition page, multimedia, enquiry/contact, authentication, dashboards, CMS, legal/informational. Passing tests is not visual approval; the owner and Codex judge the rendered result.

Status key: DONE = redesigned and rendered at 1440/820/390 (evidence in `C:\dev\symplycity-planning\media-qa\`); TODO = deficiency known, not yet redone; OK = already purpose-built, review only. Independent (Codex) verification is PENDING for every row.

| Route | Visitor and objective | Architecture family | Status and notes |
|---|---|---|---|
| /become-a-publisher/ | Prospective publisher: understand the model, enquire | Publisher opportunity | DONE (Dec 17): hero with two actions, why, role beside original photo, four-channel model with live/planned labels, candidate profile, honest support-and-terms statement, three steps, cover showcase, FAQ, enquiry. No fees, territories, training or timelines (none approved). Enquiry handler is not connected, and the form says so. Before image: not captured (page replaced before the evidence rule); text-only predecessor in git history. |
| /advertise/ | Local business: understand and enquire | Commercial conversion | PARTLY DONE (Dec 17): added the four-channel section with live/planned labels; hero, form, locator and FAQ unchanged. Still open: publication showcase and a calmer hero. No rates, circulation or outcomes. |
| /about/, /mission-and-vision/ | Anyone: who we are | Corporate landing | Mission and Vision DONE (Dec 17): coded page with photo hero, vision and mission side by side, three-part promise, standards band. About Us still TODO. |
| /contact/, /book/ | Enquirer | Enquiry | OK, review. |
| /communities/, /magazines/, /<city>/ | Resident | Directory / gallery / city landing | OK (approved rail baseline); city filter waits for a second city. |
| /albion-life/…, /maple-meadows/ | Reader | Edition / city pages | OK, review. |
| /stories/ | Reader | Editorial category | dev-only, not in production. |
| /search/, /faq/, /accessibility/, /about/standards/ | Any | Utility / legal | Search DONE; others OK. |
| Advertiser and publisher sign-in, dashboards | Existing partners | Authentication / dashboard | NOT BUILT, owner: left out until portals are ready. |
| CMS (/admin) | Editors | CMS | Sveltia; no change. |

Protected (not redesigned): masthead, hamburger Menu, logo/tagline, homepage hero video and poster, magazine cover designs, card architecture, MagazineRail.
Media rule used: only owned originals and approved covers on redesigned pages; `stock-preview` images are not used on new compositions (production gate).

Forms (owner, Dec 17): the phone number is mandatory on the advertiser and publisher forms and is format-checked in the browser and again on the server (`src/lib/phone.ts`, `public/api/_lead_lib.php`). Ownership of the number is NOT verified: a text-message code needs an SMS provider (owner decision, no paid service used). The publisher enquiry handler is still not built, and production shows the email address instead of the form.
