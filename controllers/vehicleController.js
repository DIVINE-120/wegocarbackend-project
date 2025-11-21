const db = require('../config/db');

// -----------------------------
// Add Vehicle
// -----------------------------
const addVehicle = (req, res) => {
  const { owner_id, model, category, registration_number, seats, rate_per_day, rate_per_hour, status, insurance_info } = req.body;
  const photos = req.files ? req.files.map(file => file.filename) : [];

  const sql = `INSERT INTO vehicles 
    (owner_id, model, category, registration_number, seats, rate_per_day, rate_per_hour, status, photos, insurance_info) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  db.query(
    sql,
    [
      owner_id || null,
      model,
      category || 'Sedan',
      registration_number,
      seats || null,
      rate_per_day || 0,
      rate_per_hour || 0,
      status || 'available',
      JSON.stringify(photos),
      insurance_info || null
    ],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Database error', error: err });
      res.status(201).json({ message: 'Vehicle added successfully', vehicleId: result.insertId });
    }
  );
};

// -----------------------------
// Get All Vehicles
// -----------------------------
const getAllVehicles = (req, res) => {
  db.query('SELECT * FROM vehicles', (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });

    const vehicles = results.map(v => ({ 
      ...v, 
      photos: JSON.parse(v.photos || '[]') 
    }));

    res.json({ vehicles }); // <-- wrap in an object
  });
};


// -----------------------------
// Get Vehicle by ID
// -----------------------------
const getVehicleById = (req, res) => {
  const { id } = req.params;
  db.query('SELECT * FROM vehicles WHERE id = ?', [id], (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    if (results.length === 0) return res.status(404).json({ message: 'Vehicle not found' });
    const vehicle = { ...results[0], photos: JSON.parse(results[0].photos || '[]') };
    res.json(vehicle);
  });
};

// -----------------------------
// Update Vehicle
// -----------------------------
const updateVehicle = (req, res) => {
  const { id } = req.params;
  const { owner_id, model, category, registration_number, seats, rate_per_day, rate_per_hour, status, insurance_info } = req.body;
  const photos = req.files ? req.files.map(file => file.filename) : null;

  db.query('SELECT * FROM vehicles WHERE id = ?', [id], (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    if (results.length === 0) return res.status(404).json({ message: 'Vehicle not found' });

    const vehicle = results[0];
    const updatedPhotos = photos ? JSON.stringify(photos) : vehicle.photos;

    const sql = `UPDATE vehicles 
      SET owner_id=?, model=?, category=?, registration_number=?, seats=?, rate_per_day=?, rate_per_hour=?, status=?, photos=?, insurance_info=?, updated_at=NOW() 
      WHERE id=?`;

    db.query(
      sql,
      [
        owner_id || vehicle.owner_id,
        model || vehicle.model,
        category || vehicle.category,
        registration_number || vehicle.registration_number,
        seats || vehicle.seats,
        rate_per_day || vehicle.rate_per_day,
        rate_per_hour || vehicle.rate_per_hour,
        status || vehicle.status,
        updatedPhotos,
        insurance_info || vehicle.insurance_info,
        id
      ],
      (err, result) => {
        if (err) return res.status(500).json({ message: 'Database error', error: err });
        res.json({ message: 'Vehicle updated successfully' });
      }
    );
  });
};

// -----------------------------
// Delete Vehicle
// -----------------------------
const deleteVehicle = (req, res) => {
  const { id } = req.params;
  db.query('DELETE FROM vehicles WHERE id = ?', [id], (err, result) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    res.json({ message: 'Vehicle deleted successfully' });
  });
};

// -----------------------------
// Export all functions
// -----------------------------
module.exports = {
  addVehicle,
  getAllVehicles,
  getVehicleById,
  updateVehicle,
  deleteVehicle
};
