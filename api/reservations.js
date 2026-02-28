const { MongoClient } = require('mongodb');

let cachedClient = null;

async function connectToDatabase(uri) {
  if (cachedClient) {
    return cachedClient;
  }
  const client = await MongoClient.connect(uri);
  cachedClient = client;
  return client;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const uri = process.env.MONGODB_URI;

  try {
    const client = await connectToDatabase(uri);
    const db = client.db('rangmahal');
    const reservations = db.collection('reservations');

    if (req.method === 'POST') {
      const reservationData = req.body;
      reservationData.createdAt = new Date();
      reservationData.status = 'pending';

      const result = await reservations.insertOne(reservationData);

      return res.status(201).json({
        success: true,
        reservationId: result.insertedId
      });
    }

    if (req.method === 'GET') {
      const reservationsList = await reservations
        .find({})
        .sort({ date: 1 })
        .toArray();

      return res.status(200).json({
        success: true,
        reservations: reservationsList
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Database error' 
    });
  }
};