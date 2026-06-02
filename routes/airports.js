const express = require('express');
const Airport = require('../models/Airport');
const router = express.Router();

// GET /api/airports — Get all airports
router.get('/', async (req, res) => {
  try {
    const airports = await Airport.find({});
    res.json(airports);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/airports/nearby — Find airports near coordinates
// Query: lng, lat, maxDistance (meters, default 1000km)
router.get('/nearby', async (req, res) => {
  try {
    const { lng, lat, maxDistance = 1000000 } = req.query;
    
    if (!lng || !lat) {
      return res.status(400).json({ error: 'Longitude and latitude are required.' });
    }

    const airports = await Airport.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: parseInt(maxDistance)
        }
      }
    });

    res.json(airports);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/airports/:code — Get airport by code
router.get('/:code', async (req, res) => {
  try {
    const airport = await Airport.findOne({ airportCode: req.params.code.toUpperCase() });
    if (!airport) return res.status(404).json({ error: 'Airport not found.' });
    res.json(airport);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
