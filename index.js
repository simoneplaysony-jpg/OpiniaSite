// ==========================
// IMPORT
// ==========================
const express = require('express');
const sql = require('mssql');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ==========================
// CONFIGURAZIONE DATABASE
// ==========================
const dbConfig = {
    user: 'opinia_admin',
    password: 'Opinia123!',
    server: '127.0.0.1',
    database: 'Opinia',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// ==========================
// CONNECTION POOL (IMPORTANTE)
// ==========================
let pool;

async function getPool() {
    if (!pool) {
        pool = await sql.connect(dbConfig);
        console.log('✅ Pool SQL Server creato');
    }
    return pool;
}

// ==========================
// ROTTE API
// ==========================

// Test server
app.get('/', (req, res) => {
    res.send('Opinia API online 🚀');
});

// --------------------------
// GET tutte le opere
// --------------------------
app.get('/opere', async (req, res) => {
    try {
        const pool = await getPool();
        const result = await pool
            .request()
            .query('SELECT * FROM dbo.Opera ORDER BY id_opera DESC');

        res.json(result.recordset);
    } catch (err) {
        console.error('❌ Errore GET /opere:', err.message);
        res.status(500).json({ error: 'Errore server' });
    }
});

// --------------------------
// POST nuova opera
// --------------------------
app.post('/opere', async (req, res) => {
    try {
        const { titolo, tipo, descrizione, stelle } = req.body;

        if (!titolo || !tipo) {
            return res.status(400).json({ error: 'Titolo e tipo obbligatori' });
        }

        const pool = await getPool();
        await pool.request()
            .input('titolo', sql.VarChar(200), titolo)
            .input('tipo', sql.VarChar(20), tipo)
            .input('descrizione', sql.Text, descrizione || '')
            .input('stelle', sql.Int, stelle || 0)
            .query(`
                INSERT INTO dbo.Opera
                (titolo, tipo, descrizione, stelle, data_uscita)
                VALUES
                (@titolo, @tipo, @descrizione, @stelle, GETDATE())
            `);

        res.status(201).json({ message: 'Opera aggiunta con successo' });
    } catch (err) {
        console.error('❌ Errore POST /opere:', err.message);
        res.status(500).json({ error: 'Errore server' });
    }
});

// --------------------------
// DELETE opera
// --------------------------
app.delete('/opere/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);

        const pool = await getPool();
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM dbo.Opera WHERE id_opera = @id');

        res.json({ message: 'Opera eliminata' });
    } catch (err) {
        console.error('❌ Errore DELETE /opere:', err.message);
        res.status(500).json({ error: 'Errore server' });
    }
});

// ==========================
// AVVIO SERVER
// ==========================
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server avviato su http://localhost:${PORT}`);
});
