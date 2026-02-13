const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

// Il codice cercherà la variabile su Render. Se non la trova (in locale), usa quella di backup.
const connectionString = process.env.DATABASE_URL || "postgresql://postgres.jiuppnlaowmuanvolwgv:OpiniaPassword2026@aws-1-eu-west-1.pooler.supabase.com:6543/postgres";

// Aggiungiamo il parametro per il pgbouncer se non è presente
const finalConfig = connectionString.includes('?') 
    ? connectionString 
    : `${connectionString}?pgbouncer=true`;

const pool = new Pool({
    connectionString: finalConfig,
    ssl: { rejectUnauthorized: false }
});

// Questo log ti aiuterà a capire se la connessione fallisce di nuovo
pool.on('connect', () => {
    console.log("Connesso al database Supabase con successo!");
});

pool.on('error', (err) => {
    console.error('Errore del database:', err.message);
});

// Test rotta principale
app.get('/', (req, res) => res.send("Server Opinia Online"));

// --- AUTH ---
app.post('/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(
            'INSERT INTO Utente (username, email, password_hash) VALUES ($1, $2, $3)',
            [username, email, hashedPassword]
        );
        res.status(201).json({ message: 'Ok' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.query('SELECT * FROM Utente WHERE email = $1', [email]);
        if (result.rows.length === 0) return res.status(401).json({ error: 'Utente non trovato' });
        
        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) return res.status(401).json({ error: 'Password errata' });
        
        res.json({ user: { id_utente: user.id_utente, username: user.username, email: user.email } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/opere/importa', async (req, res) => {
    try {
        const { titolo, tipo, copertina_url } = req.body;
        const result = await pool.query(
            `INSERT INTO Opera (titolo, tipo, copertina_url) 
             VALUES ($1, $2, $3) 
             ON CONFLICT (titolo) DO UPDATE SET copertina_url = EXCLUDED.copertina_url 
             RETURNING *`, [titolo, tipo, copertina_url]
        );
        res.json(result.rows[0]); // Deve restituire l'oggetto con id_opera
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- RECENSIONI ---
app.post('/recensioni', async (req, res) => {
    try {
        const { id_utente, id_opera, voto, testo } = req.body;
        const result = await pool.query(
            'INSERT INTO Recensione (id_utente, id_opera, voto, testo, data_recensione) VALUES ($1, $2, $3, $4, NOW()) RETURNING *',
            [parseInt(id_utente), parseInt(id_opera), parseFloat(voto), testo]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/recensioni/recente', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                r.id_recensione, r.voto, r.testo, r.data_recensione, 
                u.username, 
                COALESCE(o.titolo, 'Opera sconosciuta') as titolo, 
                COALESCE(o.copertina_url, 'https://via.placeholder.com/150') as copertina_url
            FROM Recensione r 
            JOIN Utente u ON r.id_utente = u.id_utente 
            LEFT JOIN Opera o ON r.id_opera = o.id_opera 
            ORDER BY r.data_recensione DESC LIMIT 6`);
        
        res.json(result.rows || []); 
    } catch (err) {
        console.error("ERRORE FEED:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// --- STATS UTENTE ---
app.get('/utenti/:id/stats', async (req, res) => {
    try {
        const result = await pool.query('SELECT COUNT(*) as totale FROM Recensione WHERE id_utente = $1', [req.params.id]);
        res.json({ totale: parseInt(result.rows[0].totale) || 0 });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server Opinia attivo su porta ${PORT}`));