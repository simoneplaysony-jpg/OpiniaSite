// ==========================
// IMPORT
// ==========================
const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const bcrypt = require('bcrypt');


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

app.post('/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Campi mancanti' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const pool = await getPool();

        await pool.request()
            .input('username', sql.VarChar(50), username)
            .input('email', sql.VarChar(100), email)
            .input('password', sql.VarChar(255), hashedPassword)
            .query(`
                INSERT INTO dbo.Utente
                (username, email, password_hash, data_registrazione)
                VALUES
                (@username, @email, @password, GETDATE())
            `);

        res.status(201).json({ message: 'Utente registrato' });
    } catch (err) {
        res.status(500).json({ error: 'Email già usata o errore server' });
    }
});


app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const pool = await getPool();

        const result = await pool.request()
            .input('email', sql.VarChar(100), email)
            .query('SELECT * FROM dbo.Utente WHERE email = @email');

        if (result.recordset.length === 0) {
            return res.status(401).json({ error: 'Credenziali errate' });
        }

        const user = result.recordset[0];
        const ok = await bcrypt.compare(password, user.password_hash);

        if (!ok) {
            return res.status(401).json({ error: 'Credenziali errate' });
        }

        res.json({
            message: 'Login ok',
            user: {
                id: user.id_utente,
                username: user.username,
                email: user.email
            }
        });
    } catch (err) {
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
