import mysql from 'mysql2/promise';

export interface MySQLConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database?: string;
}

export class MySQLManager {
  private config: MySQLConfig;
  private pool: mysql.Pool;

  constructor(config: MySQLConfig) {
    this.config = config;
    
    // 创建连接池
    this.pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }

  /**
   * 测试数据库连接
   */
  async testConnection(): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.ping();
    } finally {
      connection.release();
    }
  }

  /**
   * 执行SQL查询
   */
  async executeQuery(sql: string, database?: string): Promise<any> {
    const connection = await this.pool.getConnection();
    try {
      // 如果指定了数据库，先切换到该数据库
      if (database) {
        await connection.query(`USE \`${database}\``);
      }
      
      const [results] = await connection.query(sql);
      return results;
    } finally {
      connection.release();
    }
  }

  /**
   * 列出所有数据库
   */
  async listDatabases(): Promise<string[]> {
    const results = await this.executeQuery('SHOW DATABASES');
    return results.map((row: any) => row.Database);
  }

  /**
   * 列出指定数据库中的所有表
   */
  async listTables(database?: string): Promise<string[]> {
    let sql = 'SHOW TABLES';
    const db = database || this.config.database;
    
    if (!db) {
      throw new Error('必须指定数据库名称或在配置中设置默认数据库');
    }

    const results = await this.executeQuery(sql, db);
    const key = `Tables_in_${db}`;
    return results.map((row: any) => row[key]);
  }

  /**
   * 查看表结构
   */
  async describeTable(table: string, database?: string): Promise<any[]> {
    const sql = `DESCRIBE \`${table}\``;
    return await this.executeQuery(sql, database);
  }

  /**
   * 获取表的详细信息
   */
  async getTableInfo(table: string, database?: string): Promise<any> {
    const db = database || this.config.database;
    
    if (!db) {
      throw new Error('必须指定数据库名称或在配置中设置默认数据库');
    }

    // 获取表结构
    const columns = await this.describeTable(table, database);

    // 获取索引信息
    const indexes = await this.executeQuery(`SHOW INDEX FROM \`${table}\``, database);

    // 获取表的创建语句
    const createTableResult = await this.executeQuery(
      `SHOW CREATE TABLE \`${table}\``,
      database
    );
    const createTableSql = createTableResult[0]['Create Table'];

    // 获取表的统计信息
    const tableStats = await this.executeQuery(
      `SELECT 
        TABLE_NAME,
        ENGINE,
        TABLE_ROWS,
        AVG_ROW_LENGTH,
        DATA_LENGTH,
        INDEX_LENGTH,
        AUTO_INCREMENT,
        CREATE_TIME,
        UPDATE_TIME,
        TABLE_COLLATION,
        TABLE_COMMENT
       FROM information_schema.TABLES 
       WHERE TABLE_SCHEMA = '${db}' 
       AND TABLE_NAME = '${table}'`,
      database
    );

    return {
      tableName: table,
      database: db,
      columns,
      indexes,
      createTableSql,
      stats: tableStats[0] || null,
    };
  }

  /**
   * 关闭连接池
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}

