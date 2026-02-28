const { MongoClient } = require('mongodb');
const crypto = require('crypto');

let cachedClient = null;

async function connectToDatabase(uri) {
  if (cachedClient) {
    return cachedClient;
  }
  const client = new MongoClient(uri);
  await client.connect();
  cachedClient = client;
  return client;
}

// Simple password hashing (use bcrypt in production for better security)
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

module.exports = async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    return res.status(500).json({ 
      success: false, 
      error: 'Database not configured' 
    });
  }

  try {
    const client = await connectToDatabase(uri);
    const db = client.db('rangmahal');
    const admins = db.collection('admins');

    // POST - Login
    if (req.method === 'POST' && !req.body.action) {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          success: false,
          error: 'Username and password required'
        });
      }

      const admin = await admins.findOne({ username: username });

      if (!admin) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials'
        });
      }

      const hashedPassword = hashPassword(password);

      if (admin.password !== hashedPassword) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials'
        });
      }

      // Update last login
      await admins.updateOne(
        { username: username },
        { 
          $set: { 
            lastLogin: new Date(),
            lastLoginIP: req.headers['x-forwarded-for'] || req.connection.remoteAddress
          } 
        }
      );

      return res.status(200).json({
        success: true,
        user: {
          username: admin.username,
          role: admin.role,
          name: admin.name
        }
      });
    }

    // POST with action=init - Create default admin (first time only)
    if (req.method === 'POST' && req.body.action === 'init') {
      const count = await admins.countDocuments();

      if (count > 0) {
        return res.status(400).json({
          success: false,
          error: 'Admin users already exist'
        });
      }

      // Create default admin users
      const defaultAdmins = [
        {
          username: 'admin',
          password: hashPassword('admin123'), // Hash the password
          role: 'admin',
          name: 'Administrator',
          email: 'admin@rangmahal.com',
          createdAt: new Date()
        },
        {
          username: 'chef',
          password: hashPassword('chef123'),
          role: 'chef',
          name: 'Head Chef',
          email: 'chef@rangmahal.com',
          createdAt: new Date()
        }
      ];

      await admins.insertMany(defaultAdmins);

      return res.status(201).json({
        success: true,
        message: 'Default admin users created',
        users: defaultAdmins.map(u => ({ username: u.username, role: u.role }))
      });
    }

    // GET - List all admins (basic info only, no passwords)
    if (req.method === 'GET') {
      const adminList = await admins
        .find({})
        .project({ password: 0 }) // Don't return passwords
        .toArray();

      return res.status(200).json({
        success: true,
        admins: adminList
      });
    }

    return res.status(405).json({ 
      success: false,
      error: 'Method not allowed' 
    });

  } catch (error) {
    console.error('Auth error:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Authentication error',
      message: error.message 
    });
  }
};