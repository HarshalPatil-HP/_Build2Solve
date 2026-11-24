# Proposed GitHub promotion

Proposal only. Execute after student approval, with a clean worktree, authenticated Git and GitHub CLI, and branch permissions. Run each block from the repository root in the same PowerShell session. Stop on any failed command. Record the previous default branch and backup tag in the release notes.

1. Fetch and pin the reviewed candidate. Compare it with remote main. Check for unexpected remote-only work.

~~~powershell
git status --short
git fetch origin --prune --tags
$previousDefault = gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'
$candidate = git rev-parse task/extraction-report-fix
$oldMain = git rev-parse origin/main
git log --left-right --oneline origin/main...task/extraction-report-fix
git diff --stat origin/main task/extraction-report-fix
~~~

2. Back up the exact remote main commit with a new tag and push the backup before promotion.

~~~powershell
$backup = 'before-sahiscan-promotion-' + (Get-Date -Format yyyyMMdd-HHmmss)
git tag -a $backup $oldMain -m "Main before SahiScan promotion"
git push origin "refs/tags/$backup"
git ls-remote --tags origin "refs/tags/$backup*"
~~~

3. Publish the candidate with an ordinary push, synchronize local main and verify its tip equals the backup. If local main contains extra commits, stop and inspect.

~~~powershell
git push origin task/extraction-report-fix
git switch main
git merge --ff-only origin/main
if ((git rev-parse HEAD) -ne $oldMain) { throw 'Review local main before promotion' }
git merge-base --is-ancestor HEAD $candidate
~~~

If the last command exits 0, run `git merge --ff-only $candidate`. If it exits 1, review the divergence and use `git merge --no-ff $candidate` only after approval of the combined history. For conflicts, inspect each file; `git merge --abort` cancels an unfinished merge. For a protected main, use `gh pr create --base main --head task/extraction-report-fix --title "Promote reviewed SahiScan" --body "Review the final project and required checks."` and complete required reviews and checks on GitHub instead of pushing directly.

4. Verify the integrated tree, then publish. Run the existing offline checks before pushing. An ordinary push rejects a conflicting concurrent update.

~~~powershell
Push-Location Backend
npm run test:core
node scripts/verifyReports.js
node scripts/verifyGemini.js
Pop-Location
Push-Location Frontend
npm run lint
npm run build
Get-ChildItem scripts/verify*.mjs | ForEach-Object { node $_.FullName; if ($LASTEXITCODE) { throw 'Verification failed' } }
Pop-Location
git push origin main
git fetch origin
git merge-base --is-ancestor $candidate origin/main
gh repo edit --default-branch main
gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'
~~~

5. Roll back without rewriting published history. Before publication, an unfinished merge can be aborted. After publication, record the promoted main SHA. For an immediate rollback with no subsequent commits, create a restoration branch from remote main and restore the backed-up tree, including deletions. Review the diff and submit through normal review. If later commits exist, stop and isolate the promotion changes so later work is preserved.

~~~powershell
git fetch origin --tags
git switch -c rollback/sahiscan-promotion origin/main
git restore --source=$backup --staged --worktree -- .
git diff --cached --stat
git diff --cached --exit-code $backup --
git commit -m "Restore main tree from pre-promotion backup"
git push -u origin rollback/sahiscan-promotion
gh pr create --base main --head rollback/sahiscan-promotion --title "Restore pre-promotion main" --body "Restores the verified backup tree."
~~~

After review, merge the rollback PR. If the default branch was changed and the previous branch still exists, restore it with `gh repo edit --default-branch $previousDefault`. Retain the backup tag and candidate branch.
