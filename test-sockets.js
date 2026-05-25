/**
 * WebSocket test client for Worknoon Chat System.
 * Requires socket.io-client.
 * 
 * Instructions:
 * 1. Install socket.io-client: `npm install socket.io-client`
 * 2. Start your MongoDB server.
 * 3. Start the backend: `npm run dev`
 * 4. Run the API test first to create users and conversations: `node test-client.js`
 * 5. Run this socket test: `node test-sockets.js`
 */

const { io } = require('socket.io-client');

const SOCKET_URL = 'http://localhost:5000';
const BASE_URL = 'http://localhost:5000/api';

async function runSocketTest() {
  console.log('=== Starting WebSocket Integration Tests ===\n');

  // Let's create two test users or log them in. 
  // We'll register specific test accounts: socket.alice and socket.bob
  const timestamp = Date.now();
  const aliceEmail = `alice.socket.${timestamp}@example.com`;
  const bobEmail = `bob.socket.${timestamp}@example.com`;

  // 1. Sign up Alice
  const aliceRes = await fetch(`${BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alice Socket',
      email: aliceEmail,
      password: 'password123',
      role: 'customer'
    })
  });
  const aliceData = await aliceRes.json();
  const aliceToken = aliceData.data.token;
  const aliceId = aliceData.data.user._id;

  // 2. Sign up Bob
  const bobRes = await fetch(`${BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Bob Socket',
      email: bobEmail,
      password: 'password123',
      role: 'agent'
    })
  });
  const bobData = await bobRes.json();
  const bobToken = bobData.data.token;
  const bobId = bobData.data.user._id;

  console.log(`✓ Test accounts created. Alice: ${aliceId}, Bob: ${bobId}`);

  // 3. Create a conversation
  const convRes = await fetch(`${BASE_URL}/conversations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${aliceToken}`
    },
    body: JSON.stringify({
      participants: [bobId],
      type: 'support'
    })
  });
  const convData = await convRes.json();
  const conversationId = convData.data.conversation._id;
  console.log(`✓ Conversation room established: ${conversationId}`);

  console.log('\nConnecting Alice to WebSocket...');
  // Connect Alice via Socket.IO
  const aliceSocket = io(SOCKET_URL, {
    auth: { token: aliceToken }
  });

  aliceSocket.on('connect', () => {
    console.log(`✓ Alice connected to WebSocket. Socket ID: ${aliceSocket.id}`);
  });

  aliceSocket.on('online_users', (usersList) => {
    console.log(`[Presence Update] Online User IDs:`, usersList);
  });

  aliceSocket.on('error', (err) => {
    console.error('Alice Socket Error:', err);
  });

  // Delay Bob's connection to see presence events
  setTimeout(() => {
    console.log('\nConnecting Bob to WebSocket...');
    const bobSocket = io(SOCKET_URL, {
      auth: { token: bobToken }
    });

    bobSocket.on('connect', () => {
      console.log(`✓ Bob connected to WebSocket. Socket ID: ${bobSocket.id}`);
      
      // Alice joins conversation room
      aliceSocket.emit('join_conversation', conversationId);
      // Bob joins conversation room
      bobSocket.emit('join_conversation', conversationId);

      setTimeout(() => {
        // Alice starts typing
        console.log(`\n--- Test Typing Indicator ---`);
        console.log(`Alice emits 'typing' inside room...`);
        aliceSocket.emit('typing', { conversationId });
      }, 500);
    });

    bobSocket.on('typing', (data) => {
      console.log(`✓ Bob received 'typing' event: User ${data.name} is typing...`);
      
      // Alice stops typing
      aliceSocket.emit('stop_typing', { conversationId });
    });

    bobSocket.on('stop_typing', (data) => {
      console.log(`✓ Bob received 'stop_typing' event for User ID: ${data.userId}`);
      
      // Alice sends a message via Socket
      console.log(`\n--- Test WebSocket Message Transmission ---`);
      console.log(`Alice emits 'send_message'...`);
      aliceSocket.emit('send_message', {
        conversationId,
        text: 'Hello Bob! This is sent in real-time over WebSockets!'
      });
    });

    bobSocket.on('receive_message', (message) => {
      console.log(`✓ Bob received 'receive_message' event! Content: "${message.text}" from ${message.sender.name}`);
      
      // Bob reads the message
      console.log(`\n--- Test Message ReadReceipt ---`);
      console.log(`Bob emits 'message_read'...`);
      bobSocket.emit('message_read', { conversationId });
    });

    aliceSocket.on('message_read', (data) => {
      console.log(`✓ Alice received 'message_read' confirmation! User ID: ${data.userId} read messages in room: ${data.conversationId}`);
      
      // Terminate connection
      console.log('\n--- Tearing down connections ---');
      aliceSocket.disconnect();
      bobSocket.disconnect();
      console.log('✓ Test connections closed. Offline presence will trigger on server.');
      console.log('\n=== WebSocket Integration Tests Completed Successfully ===');
      process.exit(0);
    });
  }, 1000);
}

runSocketTest().catch(console.error);
