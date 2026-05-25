const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate a unique filename: timestamp-randomId.extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

// File Filter for basic security validation
const fileFilter = (req, file, cb) => {
  // Disallowed extensions (e.g., executables, scripts)
  const forbiddenExtensions = ['.exe', '.bat', '.sh', '.js', '.ts', '.vbs', '.scr', '.msi'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (forbiddenExtensions.includes(ext)) {
    return cb(new Error('File type not allowed for security reasons.'), false);
  }
  cb(null, true);
};

// Multer Upload Instance
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB file size limit
  }
});

module.exports = upload;
