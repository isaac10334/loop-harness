//! A single, fresh, private fixture. No repository or path comes from HTTP.
use cap_std::{
    ambient_authority,
    fs::{Dir, OpenOptions},
};
use std::{
    fs,
    io::{self, Write},
    path::Path,
    process::{Command, Stdio},
};

pub(crate) struct Worktree {
    pub base: String,
    checkout: Dir,
    admin: Dir,
    link: Vec<u8>,
}

fn git(dir: &Path, args: &[&str]) -> io::Result<()> {
    let mut command = Command::new("git");
    // Never inherit a caller's selected Git directory, index, hooks, config,
    // signing identity or templates. Run Git only while constructing fixtures.
    for (name, _) in std::env::vars_os() {
        if name
            .to_string_lossy()
            .to_ascii_uppercase()
            .starts_with("GIT_")
        {
            command.env_remove(name);
        }
    }
    let status = command
        .current_dir(dir)
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .env("GIT_CONFIG_GLOBAL", "")
        .env("GIT_ATTR_NOSYSTEM", "1")
        .env("GIT_TERMINAL_PROMPT", "0")
        .args([
            "-c",
            "user.name=Fixture",
            "-c",
            "user.email=fixture@example.invalid",
            "-c",
            "core.hooksPath=disabled-hooks",
            "-c",
            "commit.gpgSign=false",
        ])
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .status()?;
    if !status.success() {
        return Err(io::Error::other("fixture Git setup failed"));
    }
    Ok(())
}

impl Worktree {
    /// Construct an offline source history once, in a *new* repository. No
    /// network, merge, tags or publication. Pin two linear descendants of
    /// the proposed change with actual Git ancestry checks during setup.
    pub fn lineage(root: &Path, package: &[u8]) -> io::Result<[String; 3]> {
        let tree = Self::create(root)?;
        let sandbox = root.join("sandbox");
        tree.checkout.write("palette.json", package)?;
        git(&sandbox, &["add", "--", "palette.json"])?;
        let commit = |title: &str| -> io::Result<String> {
            git(
                &sandbox,
                &["commit", "--quiet", "--allow-empty", "-m", title],
            )?;
            Ok(Self::inspect(root)?.base)
        };
        let change = commit("Define the palette contract")?;
        let integrated = commit("Integration witness fixture")?;
        let descendant = commit("Release candidate fixture")?;
        git(
            &sandbox,
            &["merge-base", "--is-ancestor", &change, &integrated],
        )?;
        git(
            &sandbox,
            &["merge-base", "--is-ancestor", &integrated, &descendant],
        )?;
        Ok([change, integrated, descendant])
    }

    pub fn create(root: &Path) -> io::Result<Self> {
        // Intentionally no reuse, even after interruption. Never re-open an
        // existing source, checkout, or receipt log as a writable fixture.
        fs::create_dir(root)?;
        let source = root.join("source");
        fs::create_dir(&source)?;
        git(
            &source,
            &["init", "--quiet", "--template=", "--initial-branch=main"],
        )?;
        git(
            &source,
            &[
                "commit",
                "--quiet",
                "--allow-empty",
                "-m",
                "Empty review fixture",
            ],
        )?;
        git(
            &source,
            &[
                "worktree",
                "add",
                "--quiet",
                "--detach",
                "../sandbox",
                "HEAD",
            ],
        )?;
        Self::inspect(root)
    }

    fn inspect(root: &Path) -> io::Result<Self> {
        let root = Dir::open_ambient_dir(root, ambient_authority())?;
        let checkout = root.open_dir("sandbox")?;
        let admin = root.open_dir("source/.git/worktrees/sandbox")?;
        let link = checkout.read(".git")?;
        let base = admin.read_to_string("HEAD")?.trim().to_owned();
        if !matches!(base.len(), 40 | 64) || !base.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(io::Error::other("expected detached fixture"));
        }
        Ok(Self {
            base,
            checkout,
            admin,
            link,
        })
    }

    pub fn pinned_link(root: &Path, base: &str) -> Option<String> {
        Self::inspect(root)
            .ok()
            .filter(|tree| tree.base == base)
            .map(|tree| tree.link_digest())
    }

    pub fn link_digest(&self) -> String {
        use sha2::{Digest, Sha256};
        Sha256::digest(&self.link)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }

    // Recovery returns evidence, never a reopened writable capability.
    pub fn verifies(root: &Path, base: &str, link: &str, expected: &[u8]) -> bool {
        Self::inspect(root).is_ok_and(|tree| {
            tree.base == base
                && tree.link_digest() == link
                && tree
                    .checkout
                    .symlink_metadata("notes.md")
                    .is_ok_and(|m| m.is_file() && m.len() == expected.len() as u64)
                && tree
                    .checkout
                    .read("notes.md")
                    .is_ok_and(|bytes| bytes == expected)
        })
    }

    pub fn matches(&self, target: &str) -> bool {
        self.checkout
            .read(".git")
            .is_ok_and(|link| link == self.link)
            && self
                .admin
                .read_to_string("HEAD")
                .is_ok_and(|head| head.trim() == self.base)
            && self
                .checkout
                .symlink_metadata(target)
                .is_err_and(|e| e.kind() == io::ErrorKind::NotFound)
    }

    /// Ok(false) means the authorization expired before any create was attempted.
    pub fn add(
        &self,
        target: &str,
        bytes: &[u8],
        valid: impl FnOnce() -> bool,
    ) -> io::Result<bool> {
        // Create only. No shell, overwrite, symlink following, directory
        // traversal, or fallback to a caller-selected working directory.
        if !matches!(target, "guide.md" | "notes.md") || !self.matches(target) {
            return Err(io::Error::other("checkout changed"));
        }
        if !valid() {
            return Ok(false);
        }
        let mut file = self
            .checkout
            .open_with(target, OpenOptions::new().write(true).create_new(true))?;
        file.write_all(bytes)?;
        file.sync_all()?;
        #[cfg(test)]
        if std::env::var_os("LH_TEST_ABORT_AFTER_SYNC").is_some() {
            std::process::exit(86);
        }
        if self.checkout.read(target)? != bytes {
            return Err(io::Error::other("readback mismatch"));
        }
        Ok(true)
    }
}
