const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'yoqlama_secret_key_2025';

function tokenYasash(foydalanuvchi) {
  return jwt.sign(
    { id: foydalanuvchi.id, login: foydalanuvchi.login, rol: foydalanuvchi.rol, guruh: foydalanuvchi.guruh },
    SECRET,
    { expiresIn: '8h' }
  );
}

function tekshir(req, res, next) {
  const header = req.headers['authorization'];
  const token = header && header.split(' ')[1];
  if (!token) return res.status(401).json({ xato: 'Token kerak' });

  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ xato: 'Token yaroqsiz yoki muddati tugagan' });
  }
}

function rolTekshir(...rollar) {
  return (req, res, next) => {
    if (!rollar.includes(req.user.rol)) {
      return res.status(403).json({ xato: 'Ruxsat yo\'q' });
    }
    next();
  };
}

module.exports = { tokenYasash, tekshir, rolTekshir };
