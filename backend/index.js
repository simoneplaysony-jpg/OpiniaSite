const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

// ✅ USA VARIABILE D'AMBIENTE (non hardcodare!)
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || "postgresql://postgres.jiuppnlaowmuanvolwgv:Rationret1512@aws-1-eu-west-1.pooler.supabase.com:6543/postgres",
    ssl: { rejectUnauthorized: false }
});

// Test di connessione
pool.on('error', (err) => {
    console.error('Errore connessione DB:', err);
});

app.get('/', (req, res) => {
    res.send("Il server di Opinia è attivo e funzionante!");
});

// ========== AUTH ==========
app.post('/auth/register', async (req, res) => {
    console.log("Registrazione richiesta:", req.body.email);
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        
        await pool.query(
            'INSERT INTO Utente (username, email, password_hash) VALUES ($1, $2, $3)',
            [username, email, hashedPassword]
        );
        
        res.status(201).json({ message: 'Ok' });
    } catch (err) {
        console.error("ERRORE REGISTRAZIONE:", err.message);
        res.status(500).json({ error: err.message });
    }
});

app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.query('SELECT * FROM Utente WHERE email = $1', [email]);
        
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Utente non trovato' });
        }
        
        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Password non valida' });
        }
        
        res.json({ user: { id: user.id_utente, username: user.username, email: user.email } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ========== OPERE ==========
app.post('/opere/importa', async (req, res) => {
    try {
        const { titolo, tipo, copertina_url } = req.body;
        const result = await pool.query(
            `INSERT INTO Opera (titolo, tipo, copertina_url) 
             VALUES ($1, $2, $3) 
             ON CONFLICT (titolo) DO UPDATE SET titolo = EXCLUDED.titolo 
             RETURNING *`, [titolo, tipo, copertina_url]
        );
        res.json(result.rows[0]);
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// ========== RECENSIONI ==========
// ✅ UN SOLO endpoint POST /recensioni (ho rimosso il duplicato)
app.post('/recensioni', async (req, res) => {
    try {
        const { id_utente, id_opera, voto, testo } = req.body;
        console.log('Inserendo recensione:', { id_utente, id_opera, voto, testo });
        
        const result = await pool.query(
            'INSERT INTO Recensione (id_utente, id_opera, voto, testo, data_recensione) VALUES ($1, $2, $3, $4, NOW()) RETURNING *',
            [parseInt(id_utente), parseInt(id_opera), parseFloat(voto), testo]
        );
        
        console.log('Recensione inserita:', result.rows[0].id_recensione);
        res.json(result.rows[0]);
    } catch (err) { 
        console.error("ERRORE POST /recensioni:", err.message);
        res.status(500).json({ error: err.message }); 
    }
});

app.get('/recensioni/recente', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.id_recensione, r.voto, r.testo, r.data_recensione, u.username, o.titolo, o.copertina_url 
            FROM Recensione r 
            JOIN Utente u ON r.id_utente = u.id_utente 
            JOIN Opera o ON r.id_opera = o.id_opera 
            ORDER BY r.data_recensione DESC LIMIT 6`);
        res.json(result.rows);
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

app.get('/utenti/:id/stats', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT COUNT(*) as totale FROM Recensione WHERE id_utente = $1',
            [parseInt(req.params.id)]
        );
        res.json({ totale: parseInt(result.rows[0].totale) || 0 });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/utenti/:id/recensioni', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.id_recensione, r.voto, r.testo, o.titolo, o.copertina_url 
            FROM Recensione r
            JOIN Opera o ON r.id_opera = o.id_opera
            WHERE r.id_utente = $1
            ORDER BY r.data_recensione DESC`,
            [parseInt(req.params.id)]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/recensioni/:id', async (req, res) => {
    try {
        const { voto, testo } = req.body;
        await pool.query(
            'UPDATE Recensione SET voto = $1, testo = $2 WHERE id_recensione = $3',
            [parseFloat(voto), testo, parseInt(req.params.id)]
        );
        res.json({ message: 'OK' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/recensioni/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM Recensione WHERE id_recensione = $1', [parseInt(req.params.id)]);
        res.json({ message: 'OK' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server online sulla porta ${PORT}`));