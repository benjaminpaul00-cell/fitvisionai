// Preserve links shared before the language-specific routes existed.
if (location.hash === '#fr' || location.hash === '#es') {
  location.replace('/' + location.hash.slice(1) + location.pathname + location.search);
}
