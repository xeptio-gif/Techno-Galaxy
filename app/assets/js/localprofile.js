function isValidUsername(username) { return typeof username === 'string' && /^[a-zA-Z0-9_]{3,16}$/.test(username); } module.exports = { isValidUsername };
