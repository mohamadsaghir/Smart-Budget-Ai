/**
 * Pure JavaScript WebAssembly SQLite Database Driver Wrapper
 * Mimics the API of better-sqlite3 using sql.js to avoid native binary compilation issues.
 */
const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');
const { runMigrations } = require('./schema');

let sqlInstance = null; // Holds the raw sql.js WASM database instance
let dbPath = '';
let dbWrapperInstance = null; // Exposes the helper wrapper

function getDbPath() {
  // Store the database inside the official system AppData folder (userData)
  const userDataPath = app.getPath('userData');
  const dbFolder = path.join(userDataPath, 'SmartBudgetAI');
  
  if (!fs.existsSync(dbFolder)) {
    fs.mkdirSync(dbFolder, { recursive: true });
  }
  
  return path.join(dbFolder, 'finance.db');
}

/**
 * Flush WASM memory buffer to the physical disk file
 */
function saveDatabase() {
  if (!sqlInstance || !dbPath) return;
  try {
    const data = sqlInstance.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (err) {
    console.error('Failed to flush SQLite binary memory to disk:', err);
  }
}

/**
 * Helper class that wraps sql.js statements to provide a synchronous API
 * identical to better-sqlite3.
 */
class DatabaseWrapper {
  exec(sql) {
    sqlInstance.run(sql);
    saveDatabase();
  }

  pragma(p) {
    try {
      sqlInstance.run(`PRAGMA ${p}`);
    } catch (e) {
      console.warn('SQLite PRAGMA command not fully supported in WebAssembly:', p);
    }
  }

  prepare(sql) {
    return {
      get: (...params) => {
        let stmt;
        try {
          stmt = sqlInstance.prepare(sql);
          stmt.bind(params);
          let row = null;
          if (stmt.step()) {
            row = stmt.getAsObject();
          }
          stmt.free();
          
          // Mimic better-sqlite3: return undefined if no row was fetched
          if (!row || Object.keys(row).length === 0) {
            return undefined;
          }
          
          // Check if it is a single aggregate value that returned null
          // e.g. SUM(amount) when there are no transactions
          const keys = Object.keys(row);
          if (keys.length === 1 && row[keys[0]] === null) {
            row[keys[0]] = 0; // standard fallback
          }

          return row;
        } catch (err) {
          if (stmt) stmt.free();
          console.error('WASM SQL GET error:', err, 'SQL:', sql, 'Params:', params);
          throw err;
        }
      },

      all: (...params) => {
        let stmt;
        try {
          stmt = sqlInstance.prepare(sql);
          stmt.bind(params);
          const rows = [];
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
          stmt.free();
          return rows;
        } catch (err) {
          if (stmt) stmt.free();
          console.error('WASM SQL ALL error:', err, 'SQL:', sql, 'Params:', params);
          throw err;
        }
      },

      run: (...params) => {
        let stmt;
        try {
          stmt = sqlInstance.prepare(sql);
          stmt.bind(params);
          stmt.step();
          stmt.free();

          // Write back to disk
          saveDatabase();

          // Extract last inserted row ID
          let lastInsertRowid = 0;
          try {
            const tempStmt = sqlInstance.prepare('SELECT last_insert_rowid() AS id');
            if (tempStmt.step()) {
              lastInsertRowid = tempStmt.getAsObject().id;
            }
            tempStmt.free();
          } catch (e) {
            console.error('Failed to read last_insert_rowid:', e);
          }

          return { lastInsertRowid };
        } catch (err) {
          if (stmt) stmt.free();
          console.error('WASM SQL RUN error:', err, 'SQL:', sql, 'Params:', params);
          throw err;
        }
      }
    };
  }

  transaction(fn) {
    return (...args) => {
      try {
        sqlInstance.run('BEGIN TRANSACTION');
        const result = fn(...args);
        sqlInstance.run('COMMIT');
        saveDatabase();
        return result;
      } catch (err) {
        sqlInstance.run('ROLLBACK');
        throw err;
      }
    };
  }
}

/**
 * Loads WASM file and initiates connection
 */
async function initDatabase() {
  if (dbWrapperInstance) return dbWrapperInstance;

  dbPath = getDbPath();
  console.log('Initializing WebAssembly SQLite database at path:', dbPath);

  try {
    const SQL = await initSqlJs();
    
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      sqlInstance = new SQL.Database(fileBuffer);
    } else {
      sqlInstance = new SQL.Database();
      // Flush new database structure
      const data = sqlInstance.export();
      fs.writeFileSync(dbPath, Buffer.from(data));
    }

    dbWrapperInstance = new DatabaseWrapper();
    
    // Execute database migrations
    runMigrations(dbWrapperInstance);
    
    return dbWrapperInstance;
  } catch (err) {
    console.error('Failed to load/initialize sql.js WebAssembly engine:', err);
    throw err;
  }
}

function getDb() {
  if (!dbWrapperInstance) {
    throw new Error('Database not initialized! Call await initDatabase() first.');
  }
  return dbWrapperInstance;
}

module.exports = {
  initDatabase,
  getDb,
  getDbPath
};
