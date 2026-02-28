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
    const orders = db.collection('orders');

    // POST - Create new order
    if (req.method === 'POST') {
      const orderData = req.body;
      
      if (!orderData || !orderData.orderNumber) {
        return res.status(400).json({
          success: false,
          error: 'Invalid order data'
        });
      }

      orderData.createdAt = new Date();
      orderData.status = 'pending';
      orderData.updatedAt = new Date();

      const result = await orders.insertOne(orderData);

      return res.status(201).json({
        success: true,
        orderId: result.insertedId.toString(),
        orderNumber: orderData.orderNumber
      });
    }

    // GET - Retrieve orders
    if (req.method === 'GET') {
      const { orderNumber, status, limit } = req.query;

      let query = {};
      
      // If orderNumber is provided, search for that specific order
      if (orderNumber) {
        query.orderNumber = parseInt(orderNumber);
      }
      
      // If status is provided, filter by status
      if (status) {
        query.status = status;
      }

      const ordersList = await orders
        .find(query)
        .sort({ createdAt: -1 })
        .limit(parseInt(limit) || 100)
        .toArray();

      return res.status(200).json({
        success: true,
        count: ordersList.length,
        orders: ordersList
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
