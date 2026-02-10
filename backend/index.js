const { Pool } = require('pg');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

const pool = new Pool({
    connectionString: "postgresql://postgres.jiuppnlaowmuanvolwgv:Rationret1512@aws-1-eu-west-1.pooler.supabase.com:6543/postgres",
    ssl: { rejectUnauthorized: false }
});

// Importa Opera (Restituisce sempre l'ID per il frontend)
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
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Recensioni (Con conversione sicura dei numeri)
app.post('/recensioni', async (req, res) => {
    try {
        const { id_utente, id_opera, voto, testo } = req.body;
        await pool.query(
            'INSERT INTO Recensione (id_utente, id_opera, voto, testo) VALUES ($1, $2, $3, $4)',
            [parseInt(id_utente), parseInt(id_opera), parseFloat(voto), testo]
        );
        res.json({ message: 'Ok' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/recensioni/recente', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.*, u.username, o.titolo FROM Recensione r 
            JOIN Utente u ON r.id_utente = u.id_utente 
            JOIN Opera o ON r.id_opera = o.id_opera 
            ORDER BY r.data_recensione DESC LIMIT 6`);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/', (req, res) => {
    res.send("Il server di Opinia è attivo e funzionante!");
});

app.post('/auth/register', async (req, res) => {
    console.log("Dati ricevuti dal sito:", req.body);
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        
        console.log("Provo a inserire nel database...");
        await pool.query(
            'INSERT INTO Utente (username, email, password_hash) VALUES ($1, $2, $3)',
            [username, email, hashedPassword]
        );
        
        console.log("Inserimento riuscito!");
        res.status(201).json({ message: 'Ok' });
    } catch (err) {
        console.error("ERRORE DATABASE:", err.message);
        res.status(500).json({ error: "Errore DB: " + err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server online sulla porta ${PORT}`));