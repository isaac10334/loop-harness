//! One board attempt borrows the standalone review policy and executor. Only
//! immutable evidence is serializable; restarting cannot reconstitute a grant.
use super::*;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub(crate) struct Proposal {
    request: Request,
    link: String,
    pub digest: String,
    pub rule: String,
    pub preview: String,
}

impl Proposal {
    pub fn base(&self) -> &str {
        &self.request.base
    }
    pub fn verified(&self, root: &Path) -> bool {
        self.request.digest() == self.digest
            && self.request.target == "notes.md"
            && Worktree::verifies(
                root,
                &self.request.base,
                &self.link,
                self.request.contents.as_bytes(),
            )
    }
}

pub(crate) struct Patch(Review);

impl Patch {
    pub fn create(root: &Path, attempt: u32) -> io::Result<(Self, Proposal)> {
        let tree = Worktree::create(root)?;
        let mut item = Item::new("notes", &tree.base, "# Review notes\n")?;
        item.request.attempt = attempt;
        item.digest = item.request.digest();
        let evidence = Proposal {
            request: item.request.clone(),
            digest: item.digest.clone(),
            link: tree.link_digest(),
            rule: item.rule("add-file", false).into(),
            preview: item.rule("add-file", true).into(),
        };
        Ok((Self(Review::initialize(root, tree, vec![item])?), evidence))
    }

    pub fn decide(&mut self, digest: String, allow: bool) -> Result<(), StatusCode> {
        self.0.apply(if allow {
            Command::Approve { digest }
        } else {
            Command::Deny { digest }
        })
    }

    pub fn execute(mut self) -> bool {
        self.0.execute(0, self.0.items[0].request.clone()).is_ok()
    }
}
