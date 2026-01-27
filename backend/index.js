const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();

app.use(cors());
app.use(express.json());

const dbConfig = {
    user: 'opinia_admin',
    password: 'Opinia123!',
    server: '127.0.0.1',
    database: 'Opinia',
    port: 1433,
    options: { encrypt: false, trustServerCertificate: true }
};

let pool;
async function getPool() {
    if (!pool) {
        pool = await sql.connect(dbConfig);
        console.log('✅ Connesso a SQL Server');
    }
    return pool;
}


app.post('/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        const pool = await getPool();
        await pool.request()
            .input('u', sql.VarChar, username).input('e', sql.VarChar, email).input('p', sql.VarChar, hashedPassword)
            .query('INSERT INTO dbo.Utente (username, email, password_hash) VALUES (@u, @e, @p)');
        res.status(201).json({ message: 'Ok' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const pool = await getPool();
        const result = await pool.request().input('e', sql.VarChar, email).query('SELECT * FROM dbo.Utente WHERE email = @e');
        if (result.recordset.length === 0) return res.status(401).json({ error: 'No' });
        const user = result.recordset[0];
        if (await bcrypt.compare(password, user.password_hash)) {
            res.json({ user: { id: user.id_utente, username: user.username, email: user.email } });
        } else { res.status(401).json({ error: 'No' }); }
    } catch (err) { res.status(500).json({ error: err.message }); }
});


app.get('/opere', async (req, res) => {
    const pool = await getPool();
    const result = await pool.request().query('SELECT * FROM dbo.Opera ORDER BY id_opera DESC');
    res.json(result.recordset);
});

app.post('/opere/importa', async (req, res) => {
    const { titolo, tipo, copertina_url } = req.body;
    const pool = await getPool();
    await pool.request()
        .input('t', sql.VarChar, titolo).input('tp', sql.VarChar, tipo).input('c', sql.VarChar, copertina_url)
        .query('IF NOT EXISTS (SELECT 1 FROM dbo.Opera WHERE titolo = @t) INSERT INTO dbo.Opera (titolo, tipo, copertina_url) VALUES (@t, @tp, @c)');
    res.json({ message: 'Ok' });
});

app.post('/recensioni', async (req, res) => {
    const { id_utente, id_opera, voto, testo } = req.body;
    const pool = await getPool();
    await pool.request()
        .input('u', sql.Int, id_utente).input('o', sql.Int, id_opera).input('v', sql.Int, voto).input('t', sql.Text, testo)
        .query('INSERT INTO dbo.Recensione (id_utente, id_opera, voto, testo, data_recensione) VALUES (@u, @o, @v, @t, GETDATE())');
    res.json({ message: 'Ok' });
});

app.get('/recensioni/recente', async (req, res) => {
    const pool = await getPool();
    const result = await pool.request().query('SELECT TOP 6 r.*, u.username, o.titolo FROM dbo.Recensione r JOIN dbo.Utente u ON r.id_utente = u.id_utente JOIN dbo.Opera o ON r.id_opera = o.id_opera ORDER BY r.data_recensione DESC');
    res.json(result.recordset);
});

app.get('/utenti/:id/stats', async (req, res) => {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, req.params.id).query('SELECT COUNT(*) as totale FROM dbo.Recensione WHERE id_utente = @id');
    res.json(result.recordset[0]);
});

app.get('/utenti/:id/recensioni', async (req, res) => {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, req.params.id)
        .query('SELECT r.id_recensione, r.testo, r.voto, r.data_recensione, o.titolo, o.copertina_url FROM dbo.Recensione r JOIN dbo.Opera o ON r.id_opera = o.id_opera WHERE r.id_utente = @id ORDER BY r.data_recensione DESC');
    res.json(result.recordset);
});

app.delete('/recensioni/:id', async (req, res) => {
    const pool = await getPool();
    await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM dbo.Recensione WHERE id_recensione = @id');
    res.json({ message: 'Ok' });
});

app.put('/recensioni/:id', async (req, res) => {
    const { voto, testo } = req.body;
    const pool = await getPool();
    await pool.request().input('id', sql.Int, req.params.id).input('v', sql.Int, voto).input('t', sql.Text, testo)
        .query('UPDATE dbo.Recensione SET voto = @v, testo = @t WHERE id_recensione = @id');
    res.json({ message: 'Ok' });
});

app.listen(3000, () => console.log('🚀 Server in ascolto su porta 3000'));