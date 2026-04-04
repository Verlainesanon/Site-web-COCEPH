const path = require('path');
const fs = require('fs');

class MockStatement {
  constructor(query) {
    this.query = query;
  }
  get(...args) { 
    if (this.query.includes('COUNT(*)')) return { count: 8 };
    return null; 
  }
  all(...args) { 
    return []; 
  }
  run(...args) { 
    return { changes: 1, lastInsertRowid: Date.now() }; 
  }
}

class MockDB {
  pragma() {}
  exec() {}
  prepare(q) { return new MockStatement(q); }
  transaction(fn) { return (...args) => fn(...args); }
}

let db = null;

function getDB() {
  if (!db) {
    db = new MockDB();
  }
  return db;
}

function initDB() {
  db = getDB();
  console.log('✅ In-Memory Database initialized successfully (Mock Mode)');
  return db;
}

module.exports = { getDB, initDB };
