const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

const pool = new Pool({
    connectionString: "postgresql://postgres.jiuppnlaowmuanvolwgv:Rationret1512!!5@aws-1-eu-west-1.pooler.supabase.com:6543/postgres",
    ssl: { rejectUnauthorized: false }
});

// REGISTRAZIONE
app.post('/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(
            'INSERT INTO Utente (username, email, password_hash) VALUES ($1, $2, $3)',
            [username, email, hashedPassword]
        );
        res.status(201).json({ message: 'Ok' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// LOGIN
app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.query('SELECT * FROM Utente WHERE email = $1', [email]);
        if (result.rows.length === 0) return res.status(401).json({ error: 'No' });
        const user = result.rows[0];
        const match = await bcrypt.compare(password, user.password_hash);
        if (match) {
            res.json({ user: { id: user.id_utente, username: user.username, email: user.email } });
        } else { res.status(401).json({ error: 'No' }); }
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// IMPORTA OPERA (SISTEMATA)
app.post('/opere/importa', async (req, res) => {
    try {
        const { titolo, tipo, copertina_url } = req.body;
        // Inserisce se non esiste, altrimenti non fa nulla. RETURNING * ci dà l'ID in ogni caso.
        const result = await pool.query(
            `INSERT INTO Opera (titolo, tipo, copertina_url) 
             VALUES ($1, $2, $3) 
             ON CONFLICT (titolo) DO UPDATE SET titolo = EXCLUDED.titolo 
             RETURNING *`,
            [titolo, tipo, copertina_url]
        );
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/opere', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM Opera ORDER BY id_opera DESC');
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// RECENSIONI
app.post('/recensioni', async (req, res) => {
    try {
        const { id_utente, id_opera, voto, testo } = req.body;
        await pool.query(
            'INSERT INTO Recensione (id_utente, id_opera, voto, testo) VALUES ($1, $2, $3, $4)',
            [id_utente, id_opera, voto, testo]
        );
        res.json({ message: 'Ok' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/recensioni/recente', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.*, u.username, o.titolo 
            FROM Recensione r 
            JOIN Utente u ON r.id_utente = u.id_utente 
            JOIN Opera o ON r.id_opera = o.id_opera 
            ORDER BY r.data_recensione DESC LIMIT 6`);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));