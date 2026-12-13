"""Drop and recreate the MySQL database used by an E2E_DB_ENGINE=mysql run.

Reads DATABASE_NAME / USER / PASSWORD / HOST / PORT. Refuses any name that does not start with
`e2e_` so it can never drop a real database. The user needs DROP and CREATE on that database name.
"""
import os
import re
import sys

import pymysql

name = os.environ.get('DATABASE_NAME', '')
if not re.fullmatch(r'e2e_[A-Za-z0-9_]+', name):
    sys.exit(f"refusing to reset database {name!r}: name must match e2e_[A-Za-z0-9_]+")

conn = pymysql.connect(
    host=os.environ.get('DATABASE_HOST', '127.0.0.1'),
    port=int(os.environ.get('DATABASE_PORT', '3306')),
    user=os.environ['DATABASE_USER'],
    password=os.environ.get('DATABASE_PASSWORD', ''),
    charset='utf8mb4',
)
with conn.cursor() as cur:
    cur.execute(f'DROP DATABASE IF EXISTS `{name}`')
    cur.execute(f'CREATE DATABASE `{name}` CHARACTER SET utf8mb4')
conn.close()
