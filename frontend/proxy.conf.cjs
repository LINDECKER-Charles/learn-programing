const port = Number(process.env.SYNTAXE_API_PORT || 8080);

module.exports = {
  '/api/**': { target: `http://127.0.0.1:${port}` },
};
