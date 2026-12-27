## ADDED Requirements

### Requirement: Profile Page
The gallery build SHALL write a page at `creators/<slug>/` for each creator with at least one design that isn't removed. It SHALL show the creator's photo, name, GitHub username, bio, website and own links, and all their listed and featured designs, newest first after any pinned ones. Design cards and design pages SHALL link to it. `creators/` SHALL list all creators.

#### Scenario: Creator with several designs
- **WHEN** a creator has five listed designs and one link-only design
- **THEN** their page SHALL show the five, and not the link-only one

#### Scenario: Only a link-only design
- **WHEN** a creator's only design is link-only
- **THEN** they SHALL have a page that says no designs are listed yet, and SHALL NOT be in the creators list

### Requirement: Details from GitHub
The build SHALL read the photo, bio, website and current username from the public GitHub profile with the record's account number, and no other detail. The name SHALL be the record's. The photo SHALL be copied to the site. When GitHub can't be reached, the build SHALL use the details from the last build. When the account no longer exists, the page SHALL use the record's name without photo, bio or website.

#### Scenario: Username changed
- **WHEN** a creator changes their GitHub username
- **THEN** the next build SHALL show the new username at the same page address

#### Scenario: Old username taken by someone else
- **WHEN** another person registers the creator's old username
- **THEN** the page SHALL keep showing the creator's details

#### Scenario: GitHub down
- **WHEN** the profile lookup fails during a build
- **THEN** the build SHALL succeed with the details last published

### Requirement: Creator's Own Details
The creator record MAY hold `bio` and `website`, which SHALL replace GitHub's; up to five `https` links with labels; `availableForWork`; and `pinned`, up to six of the creator's designs. The ownership check of community records SHALL apply to all of them. Links SHALL carry `rel="nofollow ugc noopener"`.

#### Scenario: Own bio
- **WHEN** the record has a `bio`
- **THEN** the page SHALL show it instead of the GitHub bio

#### Scenario: Pinning someone else's design
- **WHEN** a record pins a design by another creator
- **THEN** CI SHALL fail and name the design

### Requirement: Collections
A creator record MAY hold up to six collections, each with a slug, a title, an optional line of text and at least two of the creator's designs. Each SHALL have a page at `creators/<slug>/<collection>/` and a place on the profile.

#### Scenario: Sharing a collection
- **WHEN** a creator defines the collection "Café menus" with four designs
- **THEN** it SHALL have its own page showing those four and the creator's name

#### Scenario: Design removed
- **WHEN** a removal leaves a collection with fewer than two designs
- **THEN** the collection's page SHALL NOT be built and the build SHALL NOT fail

### Requirement: Share Pictures
The build SHALL make a link preview (1200×630) for each profile and collection. Each profile, collection and community design page SHALL offer a portrait picture (1080×1350) and a story picture (1080×1920) as downloads, drawn in the visitor's browser, with a caption to copy. Each picture SHALL show up to four designs whole, the creator's name and the page's address. They SHALL follow the creator's hidden details.

#### Scenario: Posting a profile
- **WHEN** a creator posts their page's address on a social site
- **THEN** the preview SHALL show their designs and name

#### Scenario: Photo hidden
- **WHEN** the creator hides their photo
- **THEN** no share picture SHALL contain it

### Requirement: Profile Data
The build SHALL write what a creator's page shows as `creators/<slug>/profile.json`, with absolute addresses, for each creator in the list. It SHALL hold no hidden detail and no link-only design.

#### Scenario: Agent reads a profile
- **WHEN** an agent opens a listed creator's `profile.json`
- **THEN** it SHALL find their details, designs with their ids and pages, and collections

### Requirement: Hiding and Removing
A creator record MAY list details to hide: `photo`, `bio`, `website`. A hidden detail SHALL NOT be on any page, picture or data file of the next build. A creator SHALL be able to have their page and designs removed by a pull request or an issue.

#### Scenario: Hidden bio
- **WHEN** a record hides `bio` and the site is built
- **THEN** the bio SHALL NOT be in the page or in `creators/profiles.json`

### Requirement: Told Before Publishing
The creators guide, the share tool's confirmation and the pull request template SHALL each say that submitting a design makes a public page with the person's name and their GitHub photo, bio and website, and that those three can be hidden.

#### Scenario: First share
- **WHEN** a user is about to publish their first design with the share tool
- **THEN** the confirmation SHALL say so before anything is published

### Requirement: Regular Refresh
While the gallery is live, the site SHALL be rebuilt at least weekly so that profile details stay current.

#### Scenario: New profile photo
- **WHEN** a creator changes their GitHub photo and nothing merges that week
- **THEN** the site SHALL show the new photo within seven days
