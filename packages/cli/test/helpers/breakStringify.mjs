// Preloaded with `node --import` to make the CLI hit an unexpected exception when it prints JSON.
JSON.stringify = () => {
  throw new TypeError('boom from test');
};
