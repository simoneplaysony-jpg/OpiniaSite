const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(express.json());

// ─── DATABASE ────────────────────────────────────────────────────────────────
const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres.jiuppnlaowmuanvolwgv:OpiniaPassword2026@aws-1-eu-west-1.pooler.supabase.com:6543/postgres";

const pool = new Pool({
  connectionString: connectionString.includes('?')
    ? connectionString
    : `${connectionString}?pgbouncer=true`,
  ssl: { rejectUnauthorized: false },
});

pool.on('connect', () => console.log("✅ Connesso al database Supabase"));
pool.on('error', err => console.error('❌ Errore DB:', err.message));

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => res.send("🟢 Server Opinia Online"));

// ─── AUTH ────────────────────────────────────────────────────────────────────
app.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ error: 'Tutti i campi sono obbligatori' });

    // Controlla se email o username già esistono
    const exists = await pool.query(
      'SELECT id_utente FROM Utente WHERE email = $1 OR username = $2',
      [email, username]
    );
    if (exists.rows.length > 0)
      return res.status(409).json({ error: 'Email o username già in uso' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO Utente (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id_utente, username, email',
      [username, email, hashedPassword]
    );
    res.status(201).json({ message: 'Registrazione completata', user: result.rows[0] });
  } catch (err) {
    console.error('REGISTER ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email e password obbligatorie' });

    const result = await pool.query('SELECT * FROM Utente WHERE email = $1', [email]);
    if (result.rows.length === 0)
      return res.status(401).json({ error: 'Utente non trovato' });

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Password errata' });

    res.json({ user: { id_utente: user.id_utente, username: user.username, email: user.email } });
  } catch (err) {
    console.error('LOGIN ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── OPERE ───────────────────────────────────────────────────────────────────
app.post('/opere/importa', async (req, res) => {
  try {
    const { titolo, tipo, copertina_url } = req.body;
    if (!titolo || !tipo)
      return res.status(400).json({ error: 'Titolo e tipo obbligatori' });

    const result = await pool.query(
      `INSERT INTO Opera (titolo, tipo, copertina_url)
       VALUES ($1, $2, $3)
       ON CONFLICT (titolo) DO UPDATE SET copertina_url = EXCLUDED.copertina_url
       RETURNING *`,
      [titolo, tipo, copertina_url || null]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('IMPORTA ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── RECENSIONI ──────────────────────────────────────────────────────────────

// Crea recensione
app.post('/recensioni', async (req, res) => {
  try {
    const { id_utente, id_opera, voto, testo } = req.body;
    if (!id_utente || !id_opera || !voto)
      return res.status(400).json({ error: 'id_utente, id_opera e voto sono obbligatori' });

    // Controlla duplicato
    const dup = await pool.query(
      'SELECT id_recensione FROM Recensione WHERE id_utente=$1 AND id_opera=$2',
      [id_utente, id_opera]
    );
    if (dup.rows.length > 0)
      return res.status(409).json({ error: 'Hai già recensito questa opera' });

    const result = await pool.query(
      `INSERT INTO Recensione (id_utente, id_opera, voto, testo, data_recensione)
       VALUES ($1, $2, $3, $4, NOW()) RETURNING *`,
      [parseInt(id_utente), parseInt(id_opera), parseFloat(voto), testo || '']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST RECENSIONE ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Feed recenti (home)
app.get('/recensioni/recente', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        r.id_recensione, r.voto, r.testo, r.data_recensione,
        u.username,
        COALESCE(o.titolo, 'Opera sconosciuta') AS titolo,
        COALESCE(o.tipo, '') AS tipo,
        COALESCE(o.copertina_url, 'https://via.placeholder.com/150') AS copertina_url
      FROM Recensione r
      JOIN Utente u ON r.id_utente = u.id_utente
      LEFT JOIN Opera o ON r.id_opera = o.id_opera
      ORDER BY r.data_recensione DESC
      LIMIT 12
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('FEED ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Modifica recensione — ⚠️ ERA MANCANTE
app.put('/recensioni/:id', async (req, res) => {
  try {
    const { voto, testo } = req.body;
    const result = await pool.query(
      'UPDATE Recensione SET voto=$1, testo=$2 WHERE id_recensione=$3 RETURNING *',
      [parseFloat(voto), testo, parseInt(req.params.id)]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Recensione non trovata' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PUT RECENSIONE ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Elimina recensione — ⚠️ ERA MANCANTE
app.delete('/recensioni/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM Recensione WHERE id_recensione=$1 RETURNING id_recensione',
      [parseInt(req.params.id)]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Recensione non trovata' });
    res.json({ message: 'Recensione eliminata', id: result.rows[0].id_recensione });
  } catch (err) {
    console.error('DELETE RECENSIONE ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── UTENTI ──────────────────────────────────────────────────────────────────

// Stats utente
app.get('/utenti/:id/stats', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*) AS totale FROM Recensione WHERE id_utente=$1',
      [parseInt(req.params.id)]
    );
    res.json({ totale: parseInt(result.rows[0].totale) || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Recensioni di un utente con dettagli opera — ⚠️ ERA MANCANTE
app.get('/utenti/:id/recensioni', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        r.id_recensione, r.voto, r.testo, r.data_recensione,
        COALESCE(o.titolo, 'Opera sconosciuta') AS titolo,
        COALESCE(o.tipo, '') AS tipo,
        COALESCE(o.copertina_url, 'https://via.placeholder.com/150') AS copertina_url
      FROM Recensione r
      LEFT JOIN Opera o ON r.id_opera = o.id_opera
      WHERE r.id_utente = $1
      ORDER BY r.data_recensione DESC
    `, [parseInt(req.params.id)]);
    res.json(result.rows);
  } catch (err) {
    console.error('GET USER RECENSIONI ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── START ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server Opinia attivo su porta ${PORT}`));