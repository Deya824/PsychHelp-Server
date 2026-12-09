const dns = require("node:dns");
try {
    dns.setServers(["8.8.8.8", "8.8.4.4"]);
    dns.setDefaultResultOrder("ipv4first");
} catch (e) {}

const express = require('express');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config();
const { verifyToken, requireRole } = require('./middleware/auth');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({}));
app.use(express.json());

const uri = process.env.MONGO_DB_URI;
const client = new MongoClient(uri);

let isConnected = false;

const DUMMY_PSYCHOLOGISTS = [
    {
        userId: "psy_seed_1",
        name: "Dr. Sarah Jenkins, PsyD",
        email: "sarah.jenkins@psychease.com",
        specialization: "Clinical Psychology",
        fee: 120,
        bio: "Specializing in anxiety, depression, and stress management with 10+ years of clinical therapy experience.",
        image: "https://images.unsplash.com/photo-1594824813571-24a69985731f?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 42,
        createdAt: new Date("2024-01-15"),
        services: [
            { id: "s1", title: "Individual Therapy Session", specialization: "Clinical Psychology", fee: 120, description: "50-minute one-on-one psychological consultation." },
            { id: "s2", title: "Anxiety & Stress Management", specialization: "Clinical Psychology", fee: 140, description: "Custom mindfulness and cognitive stress reduction strategies." }
        ]
    },
    {
        userId: "psy_seed_2",
        name: "Dr. Michael Ross, PhD",
        email: "michael.ross@psychease.com",
        specialization: "Cognitive Behavioral Therapy (CBT)",
        fee: 140,
        bio: "Expert CBT therapist focusing on cognitive restructuring, phobias, and emotional self-regulation.",
        image: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 38,
        createdAt: new Date("2024-02-10"),
        services: [
            { id: "s3", title: "CBT Assessment & Protocol", specialization: "Cognitive Behavioral Therapy (CBT)", fee: 140, description: "Evidence-based CBT protocol for negative thought patterns." }
        ]
    },
    {
        userId: "psy_seed_3",
        name: "Dr. Elena Rostova",
        email: "elena.rostova@psychease.com",
        specialization: "Family & Couples Therapy",
        fee: 150,
        bio: "Compassionate couples counselor dedicated to restoring communication, intimacy, and family harmony.",
        image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 29,
        createdAt: new Date("2024-03-01"),
        services: [
            { id: "s4", title: "Couples Consultation", specialization: "Family & Couples Therapy", fee: 150, description: "Joint counseling for resolving relationship conflicts." }
        ]
    },
    {
        userId: "psy_seed_4",
        name: "Dr. David Kim, PsyD",
        email: "david.kim@psychease.com",
        specialization: "Child & Adolescent Therapy",
        fee: 110,
        bio: "Specialist in youth mental health, emotional development, and academic stress support.",
        image: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 24,
        createdAt: new Date("2024-03-20"),
        services: [
            { id: "s5", title: "Adolescent Guidance Session", specialization: "Child & Adolescent Therapy", fee: 110, description: "Supportive counseling tailored for teenagers and young adults." }
        ]
    },
    {
        userId: "psy_seed_5",
        name: "Dr. Maya Patel, PhD",
        email: "maya.patel@psychease.com",
        specialization: "Trauma & PTSD Recovery",
        fee: 135,
        bio: "Trauma-informed psychologist offering EMDR principles, somatic grounding, and post-traumatic growth support.",
        image: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 31,
        createdAt: new Date("2024-04-05"),
        services: [
            { id: "s6", title: "Trauma Recovery Session", specialization: "Trauma & PTSD Recovery", fee: 135, description: "Safe, guided therapeutic space for healing past trauma." }
        ]
    },
    {
        userId: "psy_seed_6",
        name: "Dr. Marcus Vance, PsyD",
        email: "marcus.vance@psychease.com",
        specialization: "Addiction & Behavioral Health",
        fee: 125,
        bio: "Dedicated specialist supporting individuals through behavioral habit change and substance addiction recovery.",
        image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80",
        busy: false,
        hireCount: 19,
        createdAt: new Date("2024-04-18"),
        services: [
            { id: "s7", title: "Behavioral Change Consultation", specialization: "Addiction & Behavioral Health", fee: 125, description: "Relapse prevention and positive habit formation techniques." }
        ]
    }
];

const database = client.db(process.env.AUTH_DB_NAME || "Psychology");
const psychologistCollection = database.collection("psychologistInfo");
const hireCollection = database.collection("hireRequests");
const commentCollection = database.collection("comments");
const userCollection = client.db(process.env.AUTH_DB_NAME || "Psychology").collection("user");

async function connectDB() {
    if (!isConnected) {
        await client.connect();
        isConnected = true;
        console.log('Connected to MongoDB');

        // Seed dummy psychologists if database is empty
        const count = await psychologistCollection.countDocuments();
        if (count === 0) {
            // Also check legacy collection 'lawyerInfo' if migrating existing DB
            const legacyCollection = database.collection("lawyerInfo");
            const legacyCount = await legacyCollection.countDocuments();
            if (legacyCount > 0) {
                const legacyDocs = await legacyCollection.find({}).toArray();
                await psychologistCollection.insertMany(legacyDocs);
                console.log('Migrated legacy profiles to psychologistInfo collection.');
            } else {
                await psychologistCollection.insertMany(DUMMY_PSYCHOLOGISTS);
                console.log('Seeded initial psychologist profiles.');
            }
        }
    }
}

// Ensure DB connection before any route runs
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error("DB connection failed:", err);
        res.status(500).send({ message: "Database connection failed", error: err.message });
    }
});

app.get('/', (req, res) => res.send('PsychologyCare Backend Server is Running!'));

// ==================== PSYCHOLOGIST / LAWYER PROFILE ROUTES ====================

const handlePostProfile = async (req, res) => {
    try {
        const profileData = req.body;
        if (!profileData.userId)
            return res.status(400).send({ message: "userId is required." });

        const filter = { userId: profileData.userId };
        const updateDoc = { $set: { ...profileData, updatedAt: new Date() } };
        const result = await psychologistCollection.updateOne(filter, updateDoc, { upsert: true });
        res.send({ message: "Profile saved successfully", result });
    } catch (error) {
        res.status(500).send({ message: "Error saving profile", error: error.message });
    }
};

app.post('/api/lawyer/profile', verifyToken, handlePostProfile);
app.post('/api/psychologist/profile', verifyToken, handlePostProfile);

// Get my transactions (User)
app.get('/api/transactions/my-hires', verifyToken, async (req, res) => {
    try {
        const transactions = await hireCollection.find({ 
            clientId: req.user.id, 
            paid: true 
        }).toArray();
        res.send(transactions);
    } catch (error) {
        res.status(500).send({ message: "Error fetching transactions", error });
    }
});

// Admin view for all transactions
app.get('/api/admin/transactions', async (req, res) => {
    try {
        const transactions = await hireCollection.find({ paid: true }).toArray();
        res.send(transactions);
    } catch (error) {
        res.status(500).send({ message: "Error fetching transactions", error });
    }
});

app.get('/api/transactions/user/:userId', verifyToken, requireRole('user'), async (req, res) => {
    try {
        const result = await hireCollection.find({ 
            clientId: req.params.userId, 
            paid: true 
        }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching transactions", error });
    }
});

const handleGetPsychologistTransactions = async (req, res) => {
    try {
        const idParam = req.params.lawyerId || req.params.psychologistId;
        const result = await hireCollection.find({ 
            $or: [
                { lawyerId: idParam },
                { psychologistId: idParam }
            ], 
            paid: true 
        }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching transactions", error });
    }
};

app.get('/api/transactions/lawyer/:lawyerId', verifyToken, requireRole('lawyer', 'psychologist'), handleGetPsychologistTransactions);
app.get('/api/transactions/psychologist/:psychologistId', verifyToken, requireRole('lawyer', 'psychologist'), handleGetPsychologistTransactions);

const handlePatchProfile = async (req, res) => {
    try {
        const profileData = req.body;
        if (!profileData.userId)
            return res.status(400).send({ message: "userId is required." });

        const filter = { userId: profileData.userId };
        const updateDoc = { $set: { ...profileData, updatedAt: new Date() } };
        const result = await psychologistCollection.updateOne(filter, updateDoc, { upsert: true });

        res.send({ message: "Profile saved successfully", result });
    } catch (error) {
        res.status(500).send({ message: "Error updating profile", error: error.message });
    }
};

app.patch('/api/lawyer/profile', verifyToken, handlePatchProfile);
app.patch('/api/psychologist/profile', verifyToken, handlePatchProfile);

const handlePatchServices = async (req, res) => {
    try {
        const { userId, services } = req.body;
        if (!userId)
            return res.status(400).send({ message: "userId is required." });

        const result = await psychologistCollection.updateOne(
            { userId },
            { $set: { services: services || [], updatedAt: new Date() } },
            { upsert: true }
        );

        res.send({ message: "Services saved successfully", result });
    } catch (error) {
        res.status(500).send({ message: "Error updating services", error: error.message });
    }
};

app.patch('/api/lawyer/services', verifyToken, handlePatchServices);
app.patch('/api/psychologist/services', verifyToken, handlePatchServices);

const handleGetPsychologistProfile = async (req, res) => {
    try {
        const idParam = req.params.userId || req.params.id;
        const result = await psychologistCollection.findOne({ userId: idParam });
        res.send(result || {});
    } catch (error) {
        res.status(500).send({ message: "Error fetching profile", error });
    }
};

app.get('/api/lawyer/:userId', handleGetPsychologistProfile);
app.get('/api/psychologist/:userId', handleGetPsychologistProfile);

const handleGetPsychologists = async (req, res) => {
    try {
        const result = await psychologistCollection.find({}).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching psychologists", error });
    }
};

app.get('/api/lawyers', handleGetPsychologists);
app.get('/api/psychologists', handleGetPsychologists);

// ==================== HIRE / SESSION REQUEST ROUTES ====================

app.post('/api/hire', verifyToken, async (req, res) => {
    try {
        const hireData = req.body;
        const targetId = hireData.lawyerId || hireData.psychologistId;
        if (!targetId || !hireData.clientId)
            return res.status(400).send({ message: "Missing required fields." });

        const result = await hireCollection.insertOne({
            ...hireData,
            lawyerId: targetId,
            psychologistId: targetId,
            status: "pending",
            createdAt: new Date(),
        });
        res.status(201).send(result);
    } catch (error) {
        res.status(500).send({ message: "Error creating hire request", error });
    }
});

const handleGetHireRequestsForPsychologist = async (req, res) => {
    try {
        const idParam = req.params.lawyerId || req.params.psychologistId;
        const result = await hireCollection.find({
            $or: [
                { lawyerId: idParam },
                { psychologistId: idParam }
            ]
        }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching hire requests", error });
    }
};

app.get('/api/hire/lawyer/:lawyerId', handleGetHireRequestsForPsychologist);
app.get('/api/hire/psychologist/:psychologistId', handleGetHireRequestsForPsychologist);

app.get('/api/hire/client/:clientId', async (req, res) => {
    try {
        const result = await hireCollection.find({ clientId: req.params.clientId }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching hire requests", error });
    }
});

app.get('/api/hire/check/:lawyerId/:clientId', async (req, res) => {
    try {
        const { lawyerId, clientId } = req.params;
        const hireRecord = await hireCollection.findOne({
            $or: [
                { lawyerId, clientId },
                { psychologistId: lawyerId, clientId }
            ]
        });
        res.send({ hasHired: !!hireRecord });
    } catch (error) {
        res.status(500).send({ message: "Error checking hire status", error });
    }
});

app.patch('/api/hire/:id', async (req, res) => {
    try {
        const { status, meetingLink } = req.body;
        const updateDoc = { updatedAt: new Date() };
        if (status) updateDoc.status = status;
        if (meetingLink !== undefined) updateDoc.meetingLink = typeof meetingLink === 'string' ? meetingLink.trim() : meetingLink;

        let filter = { _id: req.params.id };
        if (ObjectId.isValid(req.params.id)) {
            try {
                filter = { $or: [{ _id: new ObjectId(req.params.id) }, { _id: req.params.id }] };
            } catch (e) {
                filter = { _id: req.params.id };
            }
        }

        const result = await hireCollection.updateOne(filter, { $set: updateDoc });

        if (result.matchedCount === 0)
            return res.status(404).send({ message: "Request not found." });

        const updated = await hireCollection.findOne(filter);
        res.send({ message: "Updated successfully", result, request: updated });
    } catch (error) {
        console.error("Error updating hire request:", error);
        res.status(500).send({ message: "Error updating request", error: error.message });
    }
});

app.patch('/api/hire/:id/pay', async (req, res) => {
    try {
        let filter = { _id: req.params.id };
        if (ObjectId.isValid(req.params.id)) {
            filter = { $or: [{ _id: new ObjectId(req.params.id) }, { _id: req.params.id }] };
        }

        const result = await hireCollection.updateOne(filter, {
            $set: { paid: true, paidAt: new Date() }
        });

        if (result.matchedCount === 0)
            return res.status(404).send({ message: "Request not found." });

        res.send(result);
    } catch (error) {
        console.error("Error updating payment status:", error);
        res.status(500).send({ message: "Error updating payment status", error: error.message });
    }
});

// ==================== COMMENTS & REVIEWS ====================

app.post('/api/comments', async (req, res) => {
    try {
        const commentData = req.body;
        const targetId = commentData.lawyerId || commentData.psychologistId;
        if (!targetId || !commentData.userId || !commentData.text)
            return res.status(400).send({ message: "Missing required fields." });

        const hireRecord = await hireCollection.findOne({
            $or: [
                { lawyerId: targetId, clientId: commentData.userId },
                { psychologistId: targetId, clientId: commentData.userId }
            ]
        });

        if (!hireRecord) {
            return res.status(403).send({ message: "You must book a session with this psychologist before reviewing." });
        }

        const result = await commentCollection.insertOne({
            ...commentData,
            lawyerId: targetId,
            psychologistId: targetId,
            createdAt: new Date(),
        });
        res.status(201).send(result);
    } catch (error) {
        res.status(500).send({ message: "Error adding comment", error });
    }
});

const handleGetCommentsForPsychologist = async (req, res) => {
    try {
        const idParam = req.params.lawyerId || req.params.psychologistId;
        const result = await commentCollection.find({
            $or: [
                { lawyerId: idParam },
                { psychologistId: idParam }
            ]
        }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching comments", error });
    }
};

app.get('/api/comments/lawyer/:lawyerId', handleGetCommentsForPsychologist);
app.get('/api/comments/psychologist/:psychologistId', handleGetCommentsForPsychologist);

app.get('/api/comments/user/:userId', async (req, res) => {
    try {
        const result = await commentCollection.find({ userId: req.params.userId }).toArray();
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error fetching comments", error });
    }
});

app.patch('/api/comments/:id', verifyToken, async (req, res) => {
    try {
        const { text } = req.body;
        const result = await commentCollection.updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { text, updatedAt: new Date() } }
        );
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error updating comment", error });
    }
});

app.delete('/api/comments/:id', verifyToken, async (req, res) => {
    try {
        const result = await commentCollection.deleteOne({ _id: new ObjectId(req.params.id) });
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error deleting comment", error });
    }
});

// ==================== ADMIN ROUTES ====================

app.get('/api/admin/users', verifyToken, requireRole('admin'), async (req, res) => {
    try {
        const users = await userCollection.find({}).toArray();
        res.send(users);
    } catch (error) {
        res.status(500).send({ message: "Error fetching users", error });
    }
});

app.post('/api/auth/update-user', verifyToken, async (req, res) => {
    try {
        const { userId, name, image } = req.body;
        
        if (!userId) {
            return res.status(400).send({ message: "userId is required." });
        }

        const result = await userCollection.updateOne(
            { _id: new ObjectId(userId) }, 
            { $set: { name, image, updatedAt: new Date() } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).send({ message: "User not found." });
        }

        res.send({ message: "Profile updated successfully!" });
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Error updating profile", error });
    }
});

app.patch('/api/admin/users/:id/role', async (req, res) => {
    try {
        const { role } = req.body;
        const result = await userCollection.updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { role } }
        );

        if (result.matchedCount === 0)
            return res.status(404).send({ message: "User not found." });

        res.send(result);
    } catch (error) {
        res.status(500).send({ message: "Error updating role", error });
    }
});

app.delete('/api/admin/users/:id', async (req, res) => {
    try {
        const user = await userCollection.findOne({ _id: new ObjectId(req.params.id) });

        if (!user) return res.status(404).send({ message: "User not found." });

        await userCollection.deleteOne({ _id: new ObjectId(req.params.id) });
        await psychologistCollection.deleteOne({ userId: user._id.toString() });
        await hireCollection.deleteMany({ clientId: user._id.toString() });
        await commentCollection.deleteMany({ userId: user._id.toString() });

        res.send({ message: "User deleted successfully" });
    } catch (error) {
        res.status(500).send({ message: "Error deleting user", error });
    }
});

app.get('/api/admin/analytics', async (req, res) => {
    try {
        const totalUsers = await userCollection.countDocuments({ role: { $nin: ["lawyer", "psychologist"] } });
        const totalPsychologists = await userCollection.countDocuments({ role: { $in: ["lawyer", "psychologist"] } });
        const totalHires = await hireCollection.countDocuments({});
        const paidHires = await hireCollection.find({ paid: true }).toArray();
        const totalRevenue = paidHires.reduce((sum, h) => sum + (Number(h.fee) || 0), 0);

        res.send({
            totalUsers,
            totalPsychologists,
            totalLawyers: totalPsychologists, // backwards-compatible alias
            totalHires,
            totalRevenue,
        });
    } catch (error) {
        res.status(500).send({ message: "Error fetching analytics", error });
    }
});

app.listen(port, () => console.log(`Server listening on port ${port}`));

module.exports = app;
