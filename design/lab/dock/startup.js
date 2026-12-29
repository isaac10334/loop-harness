// Runs outside the build so opening an unbuilt checkout gives an actionable message.
if (!document.querySelector('#bench .panel')) {
  document.documentElement.removeAttribute('data-boot');
  document.body.textContent = 'Run npm --prefix design ci --ignore-scripts and npm --prefix design run dev from the repository root.';
}
