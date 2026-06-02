const express = require('express');
const mongoose = require('mongoose');
const Flight = require('../models/Flight');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// POST /api/bookings — Create a booking with seat selection
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { flightId, passengers } = req.body;
    const seatNumbers = passengers.map(p => p.seatNumber);

    // Find the flight
    const flight = await Flight.findById(flightId);
    if (!flight) {
      return res.status(404).json({ error: 'Flight not found.' });
    }

    // Check seat availability
    const conflictingSeats = seatNumbers.filter(s => flight.bookedSeats.includes(s));
    if (conflictingSeats.length > 0) {
      return res.status(409).json({ 
        error: 'Some seats were just taken! Please select different seats.', 
        conflictingSeats,
        bookedSeats: flight.bookedSeats
      });
    }

    // Book the seats
    flight.bookedSeats.push(...seatNumbers);
    await flight.save();

    // Calculate dynamic price
    const bookingRatio = (flight.bookedSeats.length - seatNumbers.length) / flight.totalSeats;
    const demandFactor = 1 + (bookingRatio * 1.5);
    const pricePerSeat = Math.round(flight.basePrice * demandFactor);
    const totalPrice = pricePerSeat * passengers.length;

    // Create booking
    const booking = new Booking({
      user: req.user.userId,
      flight: flightId,
      passengers: passengers.map(p => ({
        ...p,
        seatClass: getSeatClass(p.seatNumber, flight.seatLayout)
      })),
      totalPrice,
      status: 'confirmed',
      paymentStatus: 'paid'
    });
    
    await booking.save();

    // Emit real-time seat update to all clients
    const io = req.app.get('io');
    io.to(`flight-${flightId}`).emit('seats-updated', {
      flightId,
      bookedSeats: flight.bookedSeats,
      newlyBooked: seatNumbers
    });

    res.status(201).json({
      message: 'Booking confirmed! Welcome aboard.',
      booking: {
        bookingRef: booking.bookingRef,
        flight: flight.flightNumber,
        origin: flight.origin,
        destination: flight.destination,
        passengers: booking.passengers,
        totalPrice: booking.totalPrice,
        departureTime: flight.departureTime,
        status: booking.status
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/bookings — Get user's bookings
router.get('/', authMiddleware, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user.userId })
      .populate('flight')
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/bookings/:ref — Get booking by reference
router.get('/:ref', async (req, res) => {
  try {
    const booking = await Booking.findOne({ bookingRef: req.params.ref }).populate('flight');
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/bookings/:id — Cancel and delete a booking
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    // Ensure the user owns this booking
    if (booking.user.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this booking.' });
    }

    // Release seats back to the flight
    const flight = await Flight.findById(booking.flight);
    if (flight) {
      const seatsToRelease = booking.passengers.map(p => p.seatNumber);
      flight.bookedSeats = flight.bookedSeats.filter(s => !seatsToRelease.includes(s));
      await flight.save();

      // Notify other clients about released seats
      const io = req.app.get('io');
      io.to(`flight-${flight._id}`).emit('seats-updated', {
        flightId: flight._id,
        bookedSeats: flight.bookedSeats
      });
    }

    await Booking.findByIdAndDelete(req.params.id);

    res.json({ message: 'Booking cancelled and deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function getSeatClass(seatNumber, seatLayout) {
  const row = parseInt(seatNumber);
  if (row <= seatLayout.firstClassRows) return 'first';
  if (row <= seatLayout.firstClassRows + seatLayout.businessClassRows) return 'business';
  return 'economy';
}

module.exports = router;
