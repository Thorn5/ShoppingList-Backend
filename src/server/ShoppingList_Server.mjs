// ShoppingList_Server.mjs

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pkg from "pg";
import { config } from "dotenv";
import { createSessionMiddleware } from "../auth/sessionMiddleware.mjs";
import authRoutes from "../auth/authRoutes.mjs";

config();
const { Pool } = pkg;
const app = express();
const port = process.env.SERVER_PORT || 8001;

const pool = new Pool({
  user: process.env.POSTGRES_USER,
  host: process.env.POSTGRES_HOST,
  database: process.env.POSTGRES_DATABASE,
  password: process.env.POSTGRES_PASSWORD,
  port: process.env.POSTGRES_PORT,
});

// Store pool in app for later access in routes
app.set('pool', pool);

// Middleware
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  credentials: true // Allow cookies to be sent
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(createSessionMiddleware(pool));

// Authentication routes
app.use('/auth', authRoutes);

app.get("/", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    res.send(result.rows);
    client.release();
  } catch (err) {
    console.error(err);
    res.send("Error " + err);
  }
});

app.get("/aisles", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT * FROM aisles");
    res.json(result.rows);
    client.release();
  } catch (err) {
    console.error(err);
    res.status(500).send("Error " + err);
  }
});

app.get("/products", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT * FROM products");
    res.json(result.rows);
    client.release();
  } catch (err) {
    console.error(err);
    res.status(500).send("Error " + err);
  }
});

app.get("/shops", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT * FROM shops");
    res.json(result.rows);
    client.release();
  } catch (err) {
    console.error(err);
    res.status(500).send("Error " + err);
  }
});

app.get("/users", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT * FROM users");
    res.json(result.rows);
    client.release();
  } catch (err) {
    console.error(err);
    res.status(500).send("Error " + err);
  }
});

app.get("/lists/:id", async (req, res) => {
  try {
    // Check if user is authenticated and only allow access to their own data
    if (!req.session) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Please login to access your lists'
      });
    }

    // Optionally, verify that the requested ID matches the session user
    if (req.session.userId !== parseInt(req.params.id)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to access this data'
      });
    }

    const client = await pool.connect();
    const jsonQuerySingleUser = `
SELECT json_build_object(
    'user_id', u.user_id,
    'first_name', u.first_name,
    'last_name', u.last_name,
    'email', u.email,
    'shopping_list', (
        SELECT json_agg(
            json_build_object(
                'list_shop_id', sls.list_shop_id,
                'shop_name', s.shop_name,
                'website', s.website,
                'sort_order', sls.sort_order,
                'aisles', (
                    SELECT json_agg(
                        json_build_object(
                            'aisle_id', a.aisle_id,
                            'name', a.name,
                            'description', a.description,
                            'sort_order', lsa.sort_order,
                            'products', (
                                SELECT json_agg(
                                    json_build_object(
                                        'product_id', p.product_id,
                                        'name', p.name,
                                        'notes', lap.notes,
                                        'quantity', lap.quantity,
                                        'isChecked', lap.isChecked,
                                        'sort_order', lap.sort_order
                                    )
                                    ORDER BY lap.sort_order ASC
                                )
                                FROM list_aisle_products lap
                                JOIN products p ON lap.product_id = p.product_id
                                WHERE lap.list_shop_id = lsa.list_shop_id
                                  AND lap.aisle_id = lsa.aisle_id
                            )
                        )
                        ORDER BY lsa.sort_order ASC
                    )
                    FROM list_shop_aisles lsa
                    JOIN aisles a ON lsa.aisle_id = a.aisle_id
                    WHERE lsa.list_shop_id = sls.list_shop_id
                )
            )
            ORDER BY sls.sort_order ASC
        )
        FROM shopping_list_shops sls
        JOIN shops s ON sls.shop_id = s.shop_id
        WHERE sls.user_id = u.user_id
    ),
    'todo_list', (
        SELECT json_agg(
            json_build_object(
                'list_id', tl.list_id,
                'name', tl.name,
                'description', tl.description,
                'sort_order', tl.sort_order,
                'entries', (
                    SELECT json_agg(
                        json_build_object(
                            'entry_id', te.entry_id,
                            'name', te.name,
                            'description', te.description,
                            'due_date', te.due_date,
                            'isChecked', te.isChecked,
                            'sort_order', te.sort_order
                        )
                        ORDER BY te.sort_order ASC
                    )
                    FROM todo_entries te
                    WHERE te.list_id = tl.list_id
                )
            )
            ORDER BY tl.sort_order ASC
        )
        FROM todo_lists tl
        WHERE tl.user_id = u.user_id
    )
) AS user_data
FROM users u
    WHERE u.user_id = $1;
    `;
    console.log(`JSON query run: ${new Date().toLocaleString()}`);
    // console.log(jsonQuerySingleUser);
    const result = await client.query(jsonQuerySingleUser, [req.params.id]);
    if (result.rows.length === 0) {
      res.status(404).send("User not found");
    } else {
      res.json(result.rows[0].user_data);
    }
    client.release();
  } catch (err) {
    console.error(err);
    res.status(500).send("Error: " + err);
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
  console.log(`Server Started: ${new Date().toLocaleString()}`);
});
