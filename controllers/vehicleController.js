const db = require('../config/db');

// ============================
// ADD VEHICLE (ADMIN ONLY)
// ============================
exports.addVehicle = async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });

    const { owner_id, model, category, registration_number, seats, rate_per_day, rate_per_hour, status, insurance_info, photos } = req.body;

    if (!model || !registration_number) 
      return res.status(400).json({ message: 'Missing required fields' });

    const [existing] = await db.promise().query('SELECT * FROM vehicles WHERE registration_number = ?', [registration_number]);
    if (existing.length > 0) return res.status(400).json({ message: 'Vehicle already exists' });

    const photosJson = photos ? JSON.stringify(photos) : null;

    const [result] = await db.promise().query(
      `INSERT INTO vehicles (owner_id, model, category, registration_number, seats, rate_per_day, rate_per_hour, status, insurance_info, photos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [owner_id || null, model, category || 'Sedan', registration_number, seats || 4, rate_per_day || 0, rate_per_hour || 0, status || 'available', insurance_info || null, photosJson]
    );

    res.status(201).json({ message: 'Vehicle added', vehicle_id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// GET VEHICLES (with optional filters)
// ============================
exports.getVehicles = async (req, res) => {
  try {
    let query = 'SELECT * FROM vehicles WHERE 1=1';
    const params = [];

    if (req.query.category) {
      query += ' AND category = ?';
      params.push(req.query.category);
    }

    if (req.query.status) {
      query += ' AND status = ?';
      params.push(req.query.status);
    }

    if (req.query.seats) {
      query += ' AND seats >= ?';
      params.push(req.query.seats);
    }

    const [vehicles] = await db.promise().query(query, params);
    res.status(200).json({ vehicles });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// GET VEHICLE BY ID
// ============================
exports.getVehicleById = async (req, res) => {
  try {
    const { id } = req.params;
    const [vehicles] = await db.promise().query('SELECT * FROM vehicles WHERE id = ?', [id]);
    if (vehicles.length === 0) return res.status(404).json({ message: 'Vehicle not found' });

    res.status(200).json({ vehicle: vehicles[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// UPDATE VEHICLE (ADMIN ONLY)
// ============================
exports.updateVehicle = async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });

    const { id } = req.params;
    const fields = req.body; // {model, seats, status, rate_per_day, ...}

    const updates = [];
    const values = [];
    for (const key in fields) {
      updates.push(`${key} = ?`);
      values.push(fields[key]);
    }
    if (updates.length === 0) return res.status(400).json({ message: 'No fields to update' });

    values.push(id);

    await db.promise().query(`UPDATE vehicles SET ${updates.join(', ')} WHERE id = ?`, values);

    res.status(200).json({ message: 'Vehicle updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// DELETE VEHICLE (ADMIN ONLY)
// ============================
exports.deleteVehicle = async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });

    const { id } = req.params;

    await db.promise().query('DELETE FROM vehicles WHERE id = ?', [id]);

    res.status(200).json({ message: 'Vehicle deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
