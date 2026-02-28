const { MongoClient } = require('mongodb');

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
    const menu = db.collection('menu');

    // GET - Retrieve all menu items
    if (req.method === 'GET') {
      const items = await menu.find({}).toArray();

      return res.status(200).json({
        success: true,
        count: items.length,
        items: items
      });
    }

    // POST - Save/Update menu items
    if (req.method === 'POST') {
      const { items } = req.body;

      if (!items || !Array.isArray(items)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid menu data'
        });
      }

      // Clear existing menu and insert new items
      await menu.deleteMany({});
      
      if (items.length > 0) {
        await menu.insertMany(items);
      }

      return res.status(200).json({
        success: true,
        message: 'Menu updated successfully',
        count: items.length
      });
    }

    return res.status(405).json({ 
      success: false,
      error: `Method ${req.method} not allowed` 
    });

  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Database error',
      message: error.message 
    });
  }
};
