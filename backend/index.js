const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

const pool = new Pool({
    // NOTA: L'host deve essere quello del pooler, NON quello del db diretto
    connectionString: "postgresql://postgres:Rationret1512!!5@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true",
    ssl: { rejectUnauthorized: false }
});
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

app.get('/opere', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM Opera ORDER BY id_opera DESC');
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/opere/importa', async (req, res) => {
    try {
        const { titolo, tipo, copertina_url } = req.body;
        await pool.query(
            'INSERT INTO Opera (titolo, tipo, copertina_url) SELECT $1, $2, $3 WHERE NOT EXISTS (SELECT 1 FROM Opera WHERE titolo = $1)',
            [titolo, tipo, copertina_url]
        );
        res.json({ message: 'Ok' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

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

app.get('/utenti/:id/stats', async (req, res) => {
    try {
        const result = await pool.query('SELECT COUNT(*) as totale FROM Recensione WHERE id_utente = $1', [req.params.id]);
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/utenti/:id/recensioni', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.id_recensione, r.testo, r.voto, r.data_recensione, o.titolo, o.copertina_url 
            FROM Recensione r 
            JOIN Opera o ON r.id_opera = o.id_opera 
            WHERE r.id_utente = $1 ORDER BY r.data_recensione DESC`, [req.params.id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));