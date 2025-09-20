const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
// Middleware
app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.admin}:${process.env.password}@sajjadjim15.ac97xgz.mongodb.net/?retryWrites=true&w=majority&appName=SajjadJim15`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        const database = client.db('electronics_db');
        const collection_Products = database.collection('products');
        const purchasesCollection = database.collection('purchases'); // New collection for storing purchases

        // -------------------------- Product Purchase API --------------------------
        // Handle Purchase & Update Product Quantity
        app.post('/buy-product', async (req, res) => {
            const {
                productId,
                buyerName,
                buyerEmail,
                paymentMethod,
                purchaseDate,
                paymentAmount,
                remainingAmount,
                quantity
            } = req.body;

            try {
                // Find the product and ensure the stock is sufficient
                const product = await collection_Products.findOne({ _id: new ObjectId(productId) });
                if (!product) {
                    return res.status(404).send({ message: 'Product not found' });
                }

                if (product.quantity < quantity) {
                    return res.status(400).send({ message: 'Insufficient stock' });
                }

                // Create a new purchase record in the 'purchases' collection
                const newPurchase = {
                    productId: product._id,
                    buyerName,
                    buyerEmail,
                    paymentMethod,
                    purchaseDate,
                    paymentAmount,
                    remainingAmount,
                    quantity,
                };

                // Insert purchase into the database
                const purchaseResult = await purchasesCollection.insertOne(newPurchase);

                // Update the product quantity in the 'products' collection
                const updatedProduct = await collection_Products.updateOne(
                    { _id: new ObjectId(productId) },
                    { $inc: { quantity: -quantity } } // Decrease the product quantity
                );

                res.status(201).send({
                    message: 'Purchase recorded successfully',
                    purchaseResult,
                    updatedProduct,
                });
            } catch (error) {
                console.error(error);
                res.status(500).send({ message: 'Error processing the purchase', error: error.message });
            }
        });

        // -------------------------- Get All Purchases API --------------------------
        app.get('/buy-products', async (req, res) => {
            try {
            const purchases = await purchasesCollection.find({}).toArray();
            res.status(200).send(purchases);
            } catch (error) {
            res.status(500).send({ message: 'Error fetching purchases', error: error.message });
            }
        });

        // -------------------------- Get Purchases by Email API --------------------------
        app.get('/buy-products/:email', async (req, res) => {
            const email = req.params.email;
            try {
            const purchases = await purchasesCollection.find({ buyerEmail: email }).toArray();
            res.status(200).send(purchases);
            } catch (error) {
            res.status(500).send({ message: 'Error fetching purchases by email', error: error.message });
            }
        });

        // -------------------------- Update Remaining Payment API --------------------------
app.patch('/buy-products/:id/pay-remaining', async (req, res) => {
    const { paymentAmount } = req.body;
    const { id } = req.params;

    try {
        const purchase = await purchasesCollection.findOne({ _id: new ObjectId(id) });

        if (!purchase) {
            return res.status(404).send({ message: 'Purchase not found' });
        }

        // Ensure the paymentAmount does not exceed remainingAmount
        if (paymentAmount > purchase.remainingAmount) {
            return res.status(400).send({ message: 'Payment exceeds remaining balance' });
        }

        const updatedRemainingAmount = purchase.remainingAmount - paymentAmount;

        // Update the purchase with the new remaining amount
        const updatedPurchase = await purchasesCollection.updateOne(
            { _id: new ObjectId(id) },
            { $set: { remainingAmount: updatedRemainingAmount, paymentAmount: purchase.paymentAmount + paymentAmount } }
        );

        // If it's paid in full, update the product stock
        if (updatedRemainingAmount === 0) {
            const product = await collection_Products.findOne({ _id: new ObjectId(purchase.productId) });
            if (product) {
                await collection_Products.updateOne(
                    { _id: new ObjectId(purchase.productId) },
                    { $inc: { quantity: -purchase.quantity } }
                );
            }
        }

        res.status(200).send({
            message: 'Payment updated successfully',
            updatedPurchase,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: 'Error processing payment', error: error.message });
    }
});

        // ----------------------- Product Stock Update API ------------------------
        // Add Product Endpoint

                app.post('/products', async (req, res) => {
            const product = req.body;
            try {
                const result = await collection_Products.insertOne(product);
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: 'Failed to add product', error: error.message });
            }
        });

        // ----------------------- Product Stock Update API ------------------------
        // Add Product Endpoint

        app.post('/products', async (req, res) => {
            const product = req.body;
            try {
                const result = await collection_Products.insertOne(product);
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: 'Failed to add product', error: error.message });
            }
        });
     

        // Update Product Stock (Add/Subtract)
        app.patch('/products/:id/stock', async (req, res) => {
            const { id } = req.params;
            const { quantityChange } = req.body;  // Positive number for adding, negative for subtracting

            console.log('Updating stock for product ID:', id, 'with change:', quantityChange);
            
            // Validate that quantityChange is a number
            if (typeof quantityChange !== 'number') {
                return res.status(400).json({ message: 'Invalid quantity change.' });
            }

            try {
                // Find the product by ID
                const product = await collection_Products.findOne({ _id: new ObjectId(id) });

                if (!product) {
                    return res.status(404).json({ message: 'Product not found.' });
                }

                // Update stock
                product.quantity += quantityChange;

                // Ensure quantity doesn't go below zero
                if (product.quantity < 0) {
                    return res.status(400).json({ message: 'Insufficient stock.' });
                }

                // Save the updated product back to the database
                await collection_Products.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: { quantity: product.quantity } }
                );

                // Return the updated product
                res.json({ message: 'Product stock updated', product });
            } catch (err) {
                console.error(err);
                res.status(500).json({ message: 'Server error' });
            }
        });

        // ------------------------ Existing Product Endpoints -----------------------
        // Find a single product by id
        app.get('/products/:id', async (req, res) => {
            const id = req.params.id;
            console.log(id);
            try {
                const product = await collection_Products.findOne({ _id: new ObjectId(id) });
                if (!product) {
                    return res.status(404).send({ message: 'Product not found' });
                }
                res.send(product);
            } catch (error) {
                res.status(400).send({ message: 'Invalid ID format' });
            }
        });

        // Get all products
        app.get('/products', async (req, res) => {
            const query = {};
            const cursor = collection_Products.find(query);
            const products = await cursor.toArray();
            res.send(products);
        });

        // Delete a product by ID
        app.delete('/products/:id', async (req, res) => {
            const id = req.params.id;
            console.log("Deleting product with ID:", id);
            try {
                const result = await collection_Products.deleteOne({ _id: new ObjectId(id) });
                res.send(result);
            } catch (error) {
                res.status(400).send({ error: 'Invalid ID format' });
            }
        });
        
    } finally {
    }
}
run().catch(console.dir);



app.get('/', (req, res) => {
    res.send(
        `<html>
      <head>
        <title>Bootcamp Server</title>
        <style>
          body {
            background: linear-gradient(135deg, #f8fafc 0%, #e0e7ff 100%);
            height: 100vh;
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: 'Segoe UI', Arial, sans-serif;
          }
          .container {
            background: #fff;
            padding: 40px 60px;
            border-radius: 18px;
            box-shadow: 0 8px 32px rgba(60, 72, 88, 0.15);
            text-align: center;
          }
          h1 {
            color: #4f46e5;
            margin-bottom: 16px;
            font-size: 2.5rem;
            letter-spacing: 1px;
          }
          p {
            color: #374151;
            font-size: 1.1rem;
            margin: 10px 0;
          }

        </style>
      </head>
      <body>
        <div class="container">
          <h1>BootCamp is Always Ready for Users!</h1>
          <p><strong>BootCamp Server Running</strong></p>
          <p>This is a delivery server. Here, users can add and update tasks, and create accounts.</p>
        </div>
      </body>
    </html>`
    )
})

app.listen(port, () => {
    console.log(`Server running on port Electronics_DB Happy Customers  ${port}`);
})