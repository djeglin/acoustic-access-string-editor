# Plan: Move The Repo To A WTW-Owned GitHub Repo

## Why This Is Priority 1

The codebase is already useful enough that ownership, continuity, and discoverability matter more than any individual feature tweak. Until the repo lives in a WTW-owned location, we have avoidable delivery risk around access, stewardship, and team adoption.

## Scope

- Preserve full git history.
- Move the canonical remote into a WTW-owned GitHub org or team space.
- Keep local developer workflows working after the move.
- Make the new repo the place where future planning and implementation happens.

## Decisions Needed Up Front

- Which WTW org and team should own the repo?
- Should the repo stay private or move to an internal visibility model?
- Do we want to rename the repo at the same time, or do a straight move first?
- Who needs admin, maintainer, and read-only access?

## Proposed Approach

### Phase 1: Prepare the move

- Confirm the target GitHub org, repo name, and owners.
- Confirm whether any secrets, tokens, or environment-specific URLs are present and need cleanup before transfer.
- Decide whether issues, wiki, and branch protection should be set up immediately or as a follow-up.

### Phase 2: Transfer or recreate cleanly

- Prefer a proper repository transfer if the current hosting model allows it.
- If transfer is awkward, create the new WTW repo and push the full history to it.
- Repoint local remotes and any deployment or documentation references.

### Phase 3: Stabilize team usage

- Add a short contributor note covering setup, deployment, and where the Acoustic assets live.
- Set branch protection, default reviewers, and ownership rules if WTW standards require them.
- Confirm the people who need access can clone, branch, and review successfully.

## Risks

- Access delays if the target org or owners are not settled first.
- Losing informal knowledge if the move happens before minimal documentation is in place.
- Hidden automation or deployment references still pointing to the old remote.

## Deliverables

- WTW-owned canonical repo.
- Updated remote instructions in docs.
- Confirmed access for the expected contributors.

## Done Criteria

- `origin` points to the WTW-owned repo for the working team.
- The old location is no longer treated as canonical.
- A new teammate can find the repo and understand where to contribute.
