// index.js

// Part 1: Getting our tools ready
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3001; // The server will run on port 3001
const UPLOAD_DIR = path.join(__dirname, 'uploads'); // The folder where we'll save files

// Make sure the 'uploads' folder actually exists. If not, create it.
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR);
}

// Part 2: Setting up the rules
// Use the 'cors' tool to allow our frontend website to talk to this server
app.use(cors());

// Tell 'multer' (our file handler) where to save files
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOAD_DIR); // Save files in the 'uploads' directory
    },
    filename: function (req, file, cb) {
        // Create a unique name for the file to avoid conflicts
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + file.originalname); // The unique name is 'timestamp-randomnumber-originalfilename'
    }
});

const upload = multer({ storage: storage });

// Part 3: Creating the API Endpoints (The Server's "Doors")

// ---- The "Upload" Door ----
// Listens for a POST request at the address '/upload'
app.post('/upload', upload.single('encryptedFile'), (req, res) => {
    // 'upload.single' tells multer to expect one file named 'encryptedFile'
    if (!req.file) {
        return res.status(400).send({ error: 'You did not send a file.' });
    }
    // If we get a file, send back a success message with the unique filename.
    // This filename is the File ID!
    res.status(200).send({ fileID: req.file.filename });
});

// ---- The "Download" Door ----
// Listens for a GET request at an address like '/download/some-unique-file-name'
app.get('/download/:fileID', (req, res) => {
    const fileID = req.params.fileID;
    const filePath = path.join(UPLOAD_DIR, fileID);

    // Check if a file with this ID actually exists in our 'uploads' folder
    if (fs.existsSync(filePath)) {
        // If it exists, send the file to the user to download.
        res.download(filePath, (err) => {
            // After the download is finished, this special part runs.
            if (!err) {
                // If there was no error, DELETE THE FILE. This is the core "ephemeral" logic.
                fs.unlink(filePath, (unlinkErr) => {
                    if (unlinkErr) {
                        console.error("Error deleting the file:", unlinkErr);
                    } else {
                        console.log(`File ${fileID} was downloaded and deleted.`);
                    }
                });
            }
        });
    } else {
        // If the file doesn't exist, send a "Not Found" error.
        res.status(404).send({ error: 'File not found. It was likely already downloaded.' });
    }
});

// Part 4: The Cleanup Crew
// Use 'node-cron' (our alarm clock) to run a task every hour
cron.schedule('0 * * * *', () => {
    console.log('Running hourly cleanup to find and delete old, undownloaded files...');
    fs.readdir(UPLOAD_DIR, (err, files) => {
        if (err) return;
        files.forEach(file => {
            const filePath = path.join(UPLOAD_DIR, file);
            fs.stat(filePath, (statErr, stats) => {
                if (statErr) return;
                const oneDay = 24 * 60 * 60 * 1000;
                // If the file is more than 24 hours old...
                if (Date.now() - stats.mtime.getTime() > oneDay) {
                    // ...delete it.
                    fs.unlink(filePath, unlinkErr => {
                        if (!unlinkErr) {
                            console.log(`Cleaned up old file: ${file}`);
                        }
                    });
                }
            });
        });
    });
});

// Part 5: Starting the Server
// Tell the server to start listening for requests on its port
app.listen(PORT, () => {
    console.log(`Server is ready and listening on port ${PORT}`);
    console.log('You can test it by sending file uploads from the frontend.');
});