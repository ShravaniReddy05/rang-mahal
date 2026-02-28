const { MongoClient, ObjectId } = require('mongodb');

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
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const uri = process.env.MONGODB_URI;

  try {
    const client = await connectToDatabase(uri);
    const db = client.db('rangmahal');
    const orders = db.collection('orders');

    const { orderId, status } = req.body;

    const result = await orders.updateOne(
      { _id: new ObjectId(orderId) },
      { 
        $set: { 
          status: status,
          updatedAt: new Date()
        } 
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Status updated'
    });

  } catch (error) {
    console.error('Update error:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Failed to update status' 
    });
  }
};