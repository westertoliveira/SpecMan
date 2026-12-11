const api = acquireVsCodeApi();
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-doc]');
  if (button) api.postMessage({ type: 'openDocument', name: button.dataset.doc });
});
