//! Pure dependency decision. Only the trusted resolver may supply verified facts.
#![forbid(unsafe_code)]

use std::collections::BTreeSet;

/// A release identity selected by the consumer, not a mutable registry tag.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Ord, PartialOrd)]
pub enum Artifact<'a> {
    Npm(&'a str, &'a str),
    Crate(&'a str, &'a str),
    WindowsCli(&'a str),
}

/// One task generation waiting for artifacts from an exact integrated revision.
/// Persist the decision with the wake outbox before executing any external work.
#[derive(Debug)]
pub struct Gate<'a> {
    revision: &'a str,
    remaining: BTreeSet<Artifact<'a>>,
    reviewed_merge: bool,
    emitted: bool,
}

#[derive(Clone, Copy, Debug)]
pub enum Verified<'a> {
    ReviewedMerge,
    PublishedAndFetched(Artifact<'a>),
}

impl<'a> Gate<'a> {
    pub fn new(
        revision: &'a str,
        required: impl IntoIterator<Item = Artifact<'a>>,
    ) -> Option<Self> {
        let remaining: BTreeSet<_> = required.into_iter().collect();
        if revision.trim().is_empty() || remaining.is_empty() {
            return None;
        }
        Some(Self {
            revision,
            remaining,
            reviewed_merge: false,
            emitted: false,
        })
    }

    /// Returns true only on the transition to ready, regardless of delivery order.
    /// This is not a lease; fresh authorization is still required to resume work.
    pub fn observe(&mut self, revision: &str, fact: Verified<'a>) -> bool {
        if self.emitted || self.revision != revision {
            return false;
        }
        match fact {
            Verified::ReviewedMerge => self.reviewed_merge = true,
            Verified::PublishedAndFetched(item) => {
                self.remaining.remove(&item);
            }
        }
        self.emitted = self.reviewed_merge && self.remaining.is_empty();
        self.emitted
    }
}

#[cfg(test)]
mod tests {
    use super::{Artifact::*, Gate, Verified::*};

    #[test]
    fn merge_and_partial_publication_do_not_wake() {
        let sdk = Npm("@example/ui", "2.0.0");
        let cli = WindowsCli("2.0.0");
        let mut gate = Gate::new("rev", [sdk, cli]).unwrap();
        assert!(!gate.observe("rev", ReviewedMerge));
        assert!(!gate.observe("rev", PublishedAndFetched(sdk)));
        assert!(!gate.observe("other", PublishedAndFetched(cli)));
        assert!(!gate.observe("rev", PublishedAndFetched(WindowsCli("1.0.0"))));
        assert!(gate.observe("rev", PublishedAndFetched(cli)));
        assert!(!gate.observe("rev", PublishedAndFetched(cli)));
        assert!(!gate.observe("rev", ReviewedMerge));
    }

    #[test]
    fn receipt_may_arrive_before_merge_notification() {
        let host = Crate("example-host", "1.2.0");
        let mut gate = Gate::new("rev", [host, host]).unwrap();
        assert!(!gate.observe("rev", PublishedAndFetched(host)));
        assert!(!gate.observe("other", ReviewedMerge));
        assert!(gate.observe("rev", ReviewedMerge));
    }

    #[test]
    fn empty_request_cannot_become_ready() {
        assert!(Gate::new("rev", []).is_none());
        assert!(Gate::new(" ", [WindowsCli("2.0.0")]).is_none());
    }
}
