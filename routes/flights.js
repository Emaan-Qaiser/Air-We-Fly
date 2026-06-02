const express = require('express');
const Flight = require('../models/Flight');
const router = express.Router();

// GET /api/flights — Get all flights (optionally filter by origin)
router.get('/', async (req, res) => {
  try {
    const { origin, destination } = req.query;
    const filter = {};
    if (origin) filter.origin = origin.toUpperCase();
    if (destination) filter.destination = destination.toUpperCase();

    const flights = await Flight.find(filter);
    
    // Attach dynamic pricing
    const flightsWithPricing = flights.map(f => {
      const obj = f.toObject();
      obj.dynamicPrice = f.dynamicPrice;
      obj.availableSeats = f.totalSeats - f.bookedSeats.length;
      return obj;
    });

    res.json(flightsWithPricing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/flights/routes/:originCode — Get all routes from an airport
router.get('/routes/:originCode', async (req, res) => {
  try {
    const flights = await Flight.find({ origin: req.params.originCode.toUpperCase() });
    
    const routes = flights.map(f => ({
      id: f._id,
      flightNumber: f.flightNumber,
      origin: f.origin,
      destination: f.destination,
      originCoords: f.originCoords,
      destCoords: f.destCoords,
      basePrice: f.basePrice,
      dynamicPrice: f.dynamicPrice,
      availableSeats: f.totalSeats - f.bookedSeats.length,
      totalSeats: f.totalSeats,
      departureTime: f.departureTime,
      arrivalTime: f.arrivalTime,
      duration: f.duration,
      aircraft: f.aircraft,
      status: f.status
    }));

    res.json(routes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/flights/tracking/live — Get all in-flight positions for animation
// NOTE: This MUST be defined BEFORE /:id, otherwise Express matches "tracking" as an ID
router.get('/tracking/live', async (req, res) => {
  try {
    const flights = await Flight.find({ status: { $in: ['in-flight', 'scheduled'] } });
    
    const tracking = flights.map(f => ({
      id: f._id,
      flightNumber: f.flightNumber,
      origin: f.origin,
      destination: f.destination,
      originCoords: f.originCoords,
      destCoords: f.destCoords,
      progress: f.progress,
      currentPosition: f.currentPosition,
      altitude: f.altitude,
      speed: f.speed,
      antiGravityFuel: f.antiGravityFuel,
      status: f.status
    }));

    res.json(tracking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/flights/:id — Get single flight with seat map
router.get('/:id', async (req, res) => {
  try {
    const flight = await Flight.findById(req.params.id);
    if (!flight) return res.status(404).json({ error: 'Flight not found.' });
    
    const obj = flight.toObject();
    obj.dynamicPrice = flight.dynamicPrice;
    obj.availableSeats = flight.totalSeats - flight.bookedSeats.length;
    res.json(obj);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
