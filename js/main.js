(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  document.addEventListener('DOMContentLoaded', () => {
    NS.instance = new NS.DataDetectiveGame();
  });
})(typeof window !== 'undefined' ? window : globalThis);
