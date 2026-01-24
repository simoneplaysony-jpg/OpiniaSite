const express = require('express');
const sql = require('mssql');
const app = express();
const cors = require('cors');
app.use(cors());

app.use(express.json());

const dbConfig = {
    user: 'opinia_admin',      // L'utente creato prima
    password: 'Opinia123!',    // La password creata prima
    server: '127.0.0.1',       // L'IP che ha dato "True" nel test
    database: 'Opinia',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
    // NOTA: non serve più il driver 'msnodesqlv8' qui
};


// ROTTA PER I DATI
app.get('/opere', async (req, res) => {
    try {
        console.log("Connessione al DB in corso...");
        let pool = await sql.connect(dbConfig);
        const result = await pool.request().query('SELECT * FROM dbo.Opera');
        console.log("Dati recuperati con successo!");
        res.json(result.recordset);
    } catch (err) {
        console.error('Errore nel database:', err.message);
        res.status(500).send('Errore nel server: ' + err.message);
    }
});

// ROTTA DI BENVENUTO
app.get('/', (req, res) => {
    res.send('Opinia API Online - Vai su http://localhost:3000/opere per i dati');
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server acceso su http://localhost:${PORT}`);
});

// Rotta per aggiungere una nuova opera (Libro o Gioco)
app.post('/opere', async (req, res) => {
    try {
        const { titolo, tipo, descrizione, stelle } = req.body;
        let pool = await sql.connect(dbConfig);
        await pool.request()
            .input('titolo', sql.VarChar, titolo)
            .input('tipo', sql.VarChar, tipo)
            .input('desc', sql.Text, descrizione || '')
            .input('stelle', sql.Int, stelle || 0)
            .query('INSERT INTO dbo.Opera (titolo, tipo, descrizione, stelle, data_uscita) VALUES (@titolo, @tipo, @desc, @stelle, GETDATE())');
        
        res.status(201).json({ message: 'Aggiunto con successo!' });
    } catch (err) {
        console.error(err);
        res.status(500).send(err.message);
    }
});

// Rotta per eliminare un'opera tramite ID
app.delete('/opere/:id', async (req, res) => {
    try {
        const { id } = req.params;
        let pool = await sql.connect(dbConfig);
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM dbo.Opera WHERE id_opera = @id');
        
        res.json({ message: 'Eliminato con successo' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});