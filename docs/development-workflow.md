# Development workflow

This project uses one stable branch, `main`, plus short-lived feature branches when an increment is large enough to benefit from isolation or review.

## Start a work session

1. Open the `kitchen-001` folder in VS Code.
2. Open **Source Control** and confirm the current branch in the lower-left corner.
3. If the repository has a GitHub remote, synchronize `main` before beginning:

   ```sh
   git switch main
   git pull --ff-only
   ```

4. Run `npm test` before changing anything when returning after a long break.

## Commit on `main` or create a branch?

| Increment | Use | Examples |
| --- | --- | --- |
| Tiny, obvious, low-risk change | Commit directly to `main` | Typo, comment, one color value, documentation clarification |
| Self-contained gameplay or visual change | Feature branch | New ingredient, customer behavior, animation, room redesign |
| Change spanning several files or sessions | Feature branch | Save system, audio system, progression, Phaser migration |
| Experiment that may be discarded | Feature branch | Alternate art direction, input prototype, performance spike |
| Bug fix with uncertain cause or regression risk | Feature branch | Touch coordinate bug, state desynchronization, rendering issue |
| Urgent one-line fix with a clear test | Direct commit is fine | Broken link, misspelled asset path |

Rule of thumb: if the increment needs more than one meaningful commit, changes gameplay, or might be reverted, branch first. A branch is cheap; keep it focused and merge it promptly.

## Direct-to-main flow

Use this only for small, safe maintenance changes.

```sh
git switch main
git pull --ff-only
# make the change
npm test
git add <specific-files>
git commit -m "docs: clarify local setup"
git push
```

## Feature-branch flow

Use a short, descriptive, lowercase name such as `feature/ingredient-inventory`, `fix/mobile-drag`, or `art/warmer-lighting`.

```sh
git switch main
git pull --ff-only
git switch -c feature/ingredient-inventory
# work in small increments
npm test
git add <specific-files>
git commit -m "feat: add ingredient inventory"
git push -u origin feature/ingredient-inventory
```

When the increment is complete, open a pull request on GitHub, review the changed files and test results, merge it into `main`, then clean up locally:

```sh
git switch main
git pull --ff-only
git branch -d feature/ingredient-inventory
```

## Commit habits

- Commit one coherent idea at a time; do not mix unrelated art, gameplay, and cleanup.
- Stage specific files in VS Code's Source Control view and review the diff before committing.
- Prefer messages such as `feat: add carrot chopping`, `fix: align touch coordinates`, `art: refine pot highlights`, `test: cover heat reset`, or `docs: explain controls`.
- Run `npm test` before every commit that changes behavior. Run `npm run build` before merging a feature branch.
- Do not commit `dist/`, `Kitchen-001.html`, secrets, logs, or machine-specific editor state.
- Push at the end of a useful work session so GitHub remains a backup, even when the increment is unfinished.

## Working with Codex and VS Code

After Codex finishes an increment:

1. Review the changed files in VS Code Source Control.
2. Run the **Soup Kitchen: Test** task from **Terminal → Run Task**.
3. Ask whether the increment should remain on the current branch or move to a feature branch before committing if scope grew unexpectedly.
4. Commit only after the game and tests are in a state worth returning to.
5. Push only after verifying the commit contains no secrets or generated files.

