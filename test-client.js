/**
 * Test client for Worknoon Chat System.
 * Uses native fetch (supported in Node.js 18+) to run basic sanity tests against the API.
 * 
 * Instructions:
 * 1. Start your local MongoDB server.
 * 2. Start the backend: `npm run dev`
 * 3. In another terminal, run this test: `node test-client.js`
 */

const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('=== Starting API Sanity Tests ===\n');

  let aliceToken = '';
  let bobToken = '';
  let conversationId = '';

  // 1. Health check
  try {
    const healthRes = await fetch('http://localhost:5000/');
    const health = await healthRes.json();
    console.log('✓ Health check passed:', health.message);
  } catch (err) {
    console.error('✗ Health check failed (Is the server running?):', err.message);
    return;
  }

  // 2. Signup User A (Customer - Alice)
  console.log('\n--- Signing up Customer (Alice) ---');
  const aliceSignupBody = {
    name: 'Alice Cooper',
    email: `alice.${Date.now()}@example.com`,
    password: 'password123',
    role: 'customer'
  };

  try {
    const res = await fetch(`${BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(aliceSignupBody)
    });
    const data = await res.json();
    if (res.status === 201) {
      console.log('✓ Alice signed up successfully');
      aliceToken = data.data.token;
    } else {
      console.error('✗ Alice signup failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Alice signup failed with error:', err.message);
  }

  // 3. Signup User B (Agent - Bob)
  console.log('\n--- Signing up Agent (Bob) ---');
  const bobSignupBody = {
    name: 'Agent Bob',
    email: `bob.${Date.now()}@example.com`,
    password: 'password123',
    role: 'agent'
  };

  try {
    const res = await fetch(`${BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bobSignupBody)
    });
    const data = await res.json();
    if (res.status === 201) {
      console.log('✓ Bob signed up successfully');
      bobToken = data.data.token;
    } else {
      console.error('✗ Bob signup failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Bob signup failed with error:', err.message);
  }

  // 4. Verification of Me Endpoint (Alice)
  console.log('\n--- Fetching Current User Profile (Alice) ---');
  try {
    const res = await fetch(`${BASE_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${aliceToken}`
      }
    });
    const data = await res.json();
    if (res.ok) {
      console.log('✓ Alice profile fetched. Role:', data.data.user.role);
    } else {
      console.error('✗ Failed to fetch Alice profile:', data.message);
    }
  } catch (err) {
    console.error('✗ Me request failed:', err.message);
  }

  // 5. Fetch Users List
  console.log('\n--- Listing All Users (Authenticated) ---');
  let bobId = '';
  try {
    const res = await fetch(`${BASE_URL}/users`, {
      headers: {
        'Authorization': `Bearer ${aliceToken}`
      }
    });
    const data = await res.json();
    if (res.ok) {
      console.log(`✓ Fetched ${data.data.users.length} users successfully`);
      const bob = data.data.users.find(u => u.email === bobSignupBody.email);
      if (bob) bobId = bob._id;
    } else {
      console.error('✗ Users fetch failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Users query failed:', err.message);
  }

  // 6. Create Support Conversation
  console.log('\n--- Creating Conversation between Alice & Bob ---');
  if (!bobId) {
    console.error('✗ Cannot create conversation: Bob ID was not retrieved');
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/conversations`, {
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
    const data = await res.json();
    if (res.status === 201) {
      console.log('✓ Conversation created successfully. ID:', data.data.conversation._id);
      conversationId = data.data.conversation._id;
    } else {
      console.error('✗ Conversation creation failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Conversation call failed:', err.message);
  }

  // 7. Send message via REST endpoint
  console.log('\n--- Sending Message from Alice to Bob ---');
  if (!conversationId) {
    console.error('✗ Cannot send message: conversationId missing');
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${aliceToken}`
      },
      body: JSON.stringify({
        conversationId,
        text: 'Hello Bob! I need assistance with my recent custom order.'
      })
    });
    const data = await res.json();
    if (res.status === 201) {
      console.log('✓ Message sent successfully:', data.data.message.text);
    } else {
      console.error('✗ Message sending failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Message post failed:', err.message);
  }

  // 8. Fetch Conversation Messages
  console.log('\n--- Fetching Conversation Messages (Bob Verification) ---');
  try {
    const res = await fetch(`${BASE_URL}/messages/${conversationId}`, {
      headers: {
        'Authorization': `Bearer ${bobToken}`
      }
    });
    const data = await res.json();
    if (res.ok) {
      console.log(`✓ Bob fetched ${data.data.messages.length} messages in conversation`);
      data.data.messages.forEach(msg => {
        console.log(`  [${msg.sender.name}]: ${msg.text}`);
      });
    } else {
      console.error('✗ Fetch messages failed:', data.message);
    }
  } catch (err) {
    console.error('✗ Message fetch failed:', err.message);
  }

  console.log('\n=== Sanity Tests Completed ===');
}

runTests();
