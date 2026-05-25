# Worknoon Chat System Backend

A production-style, real-time chat backend for an eCommerce platform assessment built using Node.js, Express, MongoDB, Mongoose, and Socket.IO. Supports role-based access control, file attachment uploads, and comprehensive online presence/unread count tracking.

---

## Technical Stack

* **Runtime**: Node.js (v18+)
* **Framework**: Express.js
* **Database**: MongoDB (via Mongoose ODM)
* **Real-time Engine**: Socket.IO
* **Authentication**: JWT & Cryptographic Hashing (bcryptjs)
* **File Upload Management**: Multer
* **Configuration & Protection**: dotenv & CORS

---

## Project Structure

```text
worknoon-chat-backend/
├── src/
│   ├── config/
│   │   ├── db.js          # Mongoose database connection
│   │   └── multer.js      # Multer file storage & validation configuration
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── conversationController.js
│   │   └── messageController.js
│   ├── middleware/
│   │   ├── auth.js        # JWT protect & role-based authorize middleware
│   │   ├── error.js       # Global Express error handler
│   │   └── validation.js  # Request validation schema-checkers
│   ├── models/
│   │   ├── User.js
│   │   ├── Conversation.js
│   │   └── Message.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── conversationRoutes.js
│   │   └── messageRoutes.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── userService.js
│   │   ├── conversationService.js
│   │   └── messageService.js
│   ├── sockets/
│   │   ├── index.js       # Sockets core & JWT authentication connection wrapper
│   │   └── socketHandler.js # Real-time event logic (Join, Send, Typing, Read receipt)
│   ├── utils/
│   │   ├── apiResponse.js # Unified response wrappers
│   │   └── errors.js      # Custom error entities (BadRequest, NotFound, etc.)
│   └── app.js             # Express configuration & routes wiring
├── uploads/               # Dir for file attachments (Auto-created, Git-ignored)
├── .env                   # Local configuration variables
├── .env.example           # Example local variables template
├── package.json           # Dependencies mapping
├── test-client.js         # REST API automated sanity checker
└── test-sockets.js        # WebSockets integration automated checker
```

---

## Installation & Setup

1. **Clone or Move to Workspace**:
   Ensure you are in the project's root directory (`worknoon-chat-backend`).

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root directory (based on `.env.example`):
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/worknoon-chat
   JWT_SECRET=supersecretjwtsecretforworknoonchatapplication2026
   CLIENT_URL=http://localhost:3000
   ```

4. **Start local Database**:
   Make sure MongoDB is running locally on port `27017` or use your remote MongoDB Atlas URI.

5. **Start Dev Server**:
   ```bash
   npm run dev
   ```
   The backend server will launch on `http://localhost:5000`.

---

## REST API Endpoints

### 1. Authentication (`/api/auth`)

* **`POST /signup`** (Public)
  * Registers a new user.
  * **Payload**:
    ```json
    {
      "name": "John Doe",
      "email": "john@example.com",
      "password": "securepassword",
      "role": "customer",      // Roles: admin, agent, customer, designer, merchant
      "avatar": "https://url.to/avatar.png"
    }
    ```
  * **Response (201 Created)**:
    ```json
    {
      "status": "success",
      "message": "User registered successfully",
      "data": {
        "user": {
          "_id": "60c72b2f9b1d8...",
          "name": "John Doe",
          "email": "john@example.com",
          "role": "customer",
          "avatar": "https://url.to/avatar.png",
          "online": false,
          "lastSeen": "2026-05-24T00:00:00.000Z",
          "createdAt": "2026-05-24T00:00:00.000Z",
          "updatedAt": "2026-05-24T00:00:00.000Z"
        },
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```

* **`POST /login`** (Public)
  * Logs in a user.
  * **Payload**:
    ```json
    {
      "email": "john@example.com",
      "password": "securepassword"
    }
    ```
  * **Response (200 OK)**: Contains user details and jwt token.

* **`GET /me`** (Protected)
  * Retrieves details of the currently logged-in user.
  * **Headers**: `Authorization: Bearer <jwt-token>`

---

### 2. Users Directory (`/api/users`)

* **`GET /`** (Protected)
  * Returns list of all users.
  * **Query Params (Optional)**:
    * `role`: Filter by role (`admin`, `agent`, `customer`, `designer`, `merchant`)
    * `online`: Filter by active presence (`true`, `false`)
    * `search`: Searches query string against names and emails.
  * **Headers**: `Authorization: Bearer <jwt-token>`

* **`GET /:id`** (Protected)
  * Fetches a specific user profile details by ID.
  * **Headers**: `Authorization: Bearer <jwt-token>`

---

### 3. Conversations Manager (`/api/conversations`)

* **`GET /`** (Protected)
  * Lists all conversations where the logged-in user is a participant. Sorted automatically by `updatedAt` in descending order (conversations with latest messages appear first).
  * **Headers**: `Authorization: Bearer <jwt-token>`

* **`POST /`** (Protected)
  * Establishes a conversation. If an identical conversation (same participants and type) already exists, it is returned instead.
  * **Payload**:
    ```json
    {
      "participants": ["60c72b2f9b1d8b2bad000002"], // Array of user IDs (other than creator)
      "type": "support"                            // Types: support, merchant, designer
    }
    ```
  * **Headers**: `Authorization: Bearer <jwt-token>`

* **`GET /:id`** (Protected)
  * Fetches detailed information for a single conversation. Emits a `403 Forbidden` if the user is not a participant.
  * **Headers**: `Authorization: Bearer <jwt-token>`

---

### 4. Messages & Attachments (`/api/messages`)

* **`GET /:conversationId`** (Protected)
  * Fetches conversation messages in reverse-chronological order.
  * **Query Params (Optional)**:
    * `limit`: Number of messages (default: 50)
    * `page`: Page index (default: 1)
  * **Headers**: `Authorization: Bearer <jwt-token>`

* **`POST /`** (Protected)
  * Sends a message via REST API supporting text and file attachments.
  * **Body Format**: `multipart/form-data`
  * **Keys**:
    * `conversationId`: Mongo ID of target conversation (String)
    * `text`: Text message content (String)
    * `attachments`: Array of files (files will be stored in `uploads/` and mapped to array paths in database message)
  * **Headers**: `Authorization: Bearer <jwt-token>`

---

## Socket.IO Events (Real-time Integration)

All connections require authentication. Pass the JWT token in `auth.token` or in connection `query.token`.

```javascript
const socket = io("http://localhost:5000", {
  auth: {
    token: "Bearer <your-jwt-token>"
  }
});
```

### Connection & Disconnect Events
* **`connection`** (Server-side)
  * Marks the connecting user as `online: true` in the DB.
  * Automatically joins a private room named `user_<userId>`.
  * Emits `online_users` to all sockets.
* **`disconnect`** (Server-side)
  * Removes socket.
  * If no other socket tabs exist for this user, updates DB to `online: false` and sets `lastSeen: now`.
  * Emits updated list of user IDs via `online_users`.

### Client-to-Server Events
* **`join_conversation`**
  * Joins room `conversationId`.
  * **Payload**: `conversationId` (String)
* **`send_message`**
  * Saves a message to the database and broadcasts it.
  * **Payload**:
    ```json
    {
      "conversationId": "60c72b2f9b1d8b2bad000003",
      "text": "Hello, this is a real-time socket message",
      "attachments": []
    }
    ```
* **`typing`**
  * Signals client is typing.
  * **Payload**: `{ conversationId }`
* **`stop_typing`**
  * Signals client stopped typing.
  * **Payload**: `{ conversationId }`
* **`message_read`**
  * Marks all messages in conversation as read for the user, resets the unread count map in MongoDB, and triggers broadcast.
  * **Payload**: `{ conversationId }`

### Server-to-Client Broadcast Events
* **`online_users`**
  * Broadcast to everyone listing active user IDs.
  * **Payload**: `["60c72b2f9b1d8b...", "60c72b2f9b1d8c..."]`
* **`receive_message`**
  * Dispatched to all room sockets when a message is successfully saved.
  * **Payload**: Populated Message object containing `sender` details and `attachments`.
* **`typing`**
  * Broadcast to other room sockets.
  * **Payload**: `{ conversationId, userId, name }`
* **`stop_typing`**
  * Broadcast to other room sockets.
  * **Payload**: `{ conversationId, userId }`
* **`message_read`**
  * Dispatched to room sockets when a participant opens/reads a conversation.
  * **Payload**: `{ conversationId, userId }`

---

## Security Implementations

1. **Encrypted Passwords**: Passwords are encrypted on-the-fly via a pre-save hook in the User model using `bcryptjs`.
2. **Selective Password Field**: Mongoose User model sets `password: { select: false }` by default to prevent accidental exposure in responses.
3. **CORS Safe-Listing**: Configurable access allowance using environment variables.
4. **Multer Extension Blacklist**: Rejects executable/script files (`.exe`, `.sh`, etc.) to prevent malicious remote file execution.
5. **WebSocket Authentication**: The Socket.IO middleware verifies user tokens on initial handshake, rejecting any unauthenticated sockets.
6. **Robust Route RBAC**: Custom `authorize(...roles)` middleware stops unauthorized roles from accessing sensitive operations.

---

## Verification Testing (Self-Checking Suite)

Two pre-configured scripts are included to test and verify the entire backend application.

### Test 1: REST API Sanity Check (No dependencies required)
Verifies: server health, signup flow for customer/agent roles, token creation, role validation, conversation initialization, and REST messaging.
```bash
node test-client.js
```

### Test 2: Real-time WebSocket Flow
Verifies: authenticated socket handshakes, room entry, real-time typing indicators, messaging broadcasts, read receipt loops, and disconnect triggers.
```bash
# 1. Install required test client library
npm install socket.io-client

# 2. Run the real-time test script
node test-sockets.js
```
#   w o r k n o o n - c h a t - b a c k e n d  
 