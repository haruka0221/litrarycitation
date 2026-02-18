#!/usr/bin/env python3
"""
Catalog Builder
Generates unified catalog.csv from multiple text sources

Usage:
    cd ~/litrarycitation
    python catalog/build_catalog.py
"""

import os
import csv
import json
from pathlib import Path

class CatalogBuilder:
    def __init__(self, base_dir):
        self.base_dir = Path(base_dir)
        self.texts_dir = self.base_dir / 'texts'
        self.catalog_path = self.base_dir / 'catalog' / 'catalog.csv'
        self.entries = []
    
    def scan_gutenberg(self):
        """Scan Project Gutenberg texts"""
        pg_dir = self.texts_dir / 'pg'
        if not pg_dir.exists():
            print("⚠️  Gutenberg directory not found")
            return
        
        print(f"📚 Scanning Gutenberg texts in {pg_dir}")
        
        # 既存のpg_catalog.csvがあれば読み込む（オプション）
        pg_catalog = self.base_dir / 'gutenberg_feeds' / 'pg_catalog.csv'
        pg_metadata = {}
        
        if pg_catalog.exists():
            print(f"📖 Loading Gutenberg metadata from {pg_catalog}")
            with open(pg_catalog, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    pg_id = row['Text#']
                    pg_metadata[pg_id] = row
        
        for text_file in pg_dir.glob('pg*.txt'):
            pg_id = text_file.stem.replace('pg', '')
            
            # メタデータがあれば使用
            if pg_id in pg_metadata:
                meta = pg_metadata[pg_id]
                title = meta.get('Title', text_file.stem)
                author = meta.get('Authors', '')
                language = meta.get('Language', 'en')
                year = meta.get('Issued', '')[:4] if meta.get('Issued') else ''
                subjects = meta.get('Subjects', '')
            else:
                title = text_file.stem
                author = ''
                language = 'en'
                year = ''
                subjects = ''
            
            self.entries.append({
                'source': 'pg',
                'work_id': pg_id,
                'title': title,
                'author': author,
                'language': language,
                'text_path': f'texts/pg/{text_file.name}',
                'format': 'line',
                'year': year,
                'subjects': subjects,
                'metadata': json.dumps({'pg_id': int(pg_id)})
            })
        
        print(f"✅ Found {len([e for e in self.entries if e['source'] == 'pg'])} Gutenberg texts")
    
    def scan_bible(self):
        """Scan Bible texts"""
        bible_dir = self.texts_dir / 'bible'
        if not bible_dir.exists():
            print("⚠️  Bible directory not found")
            return
        
        print(f"📖 Scanning Bible texts in {bible_dir}")
        
        bible_versions = {
            'eng-eng-kjv.txt': ('kjv', 'King James Version', 'en', 'KJV'),
            'lat-lat-vul.txt': ('vulgate', 'Vulgate', 'la', 'Vulgate'),
            'grc-grcbyz.txt': ('byzantine', 'Byzantine Greek', 'grc', 'Byzantine')
        }
        
        for filename, (work_id, title, lang, version) in bible_versions.items():
            filepath = bible_dir / filename
            if filepath.exists():
                self.entries.append({
                    'source': 'bible',
                    'work_id': work_id,
                    'title': title,
                    'author': '',
                    'language': lang,
                    'text_path': f'texts/bible/{filename}',
                    'format': 'verse',
                    'year': '',
                    'subjects': 'Bible',
                    'metadata': json.dumps({
                        'vref_path': 'texts/bible/vref.txt',
                        'version': version
                    })
                })
        
        print(f"✅ Found {len([e for e in self.entries if e['source'] == 'bible'])} Bible versions")
    
    def scan_hathitrust(self):
        """Scan HathiTrust texts (future)"""
        htrc_dir = self.texts_dir / 'htrc'
        if not htrc_dir.exists():
            print("⚠️  HathiTrust directory not found")
            return
        
        print(f"📚 Scanning HathiTrust texts in {htrc_dir}")
        # TODO: Implement HathiTrust scanning
        print("⚠️  HathiTrust scanning not yet implemented")
    
    def build_catalog(self):
        """Build unified catalog"""
        print("\n🔨 Building unified catalog...")
        
        # Scan all sources
        self.scan_gutenberg()
        self.scan_bible()
        self.scan_hathitrust()
        
        # Write catalog
        self.catalog_path.parent.mkdir(parents=True, exist_ok=True)
        
        with open(self.catalog_path, 'w', encoding='utf-8', newline='') as f:
            fieldnames = ['source', 'work_id', 'title', 'author', 'language', 
                         'text_path', 'format', 'year', 'subjects', 'metadata']
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            
            writer.writeheader()
            writer.writerows(self.entries)
        
        print(f"\n✅ Catalog generated: {self.catalog_path}")
        print(f"📊 Total entries: {len(self.entries)}")
        print(f"   - Gutenberg: {len([e for e in self.entries if e['source'] == 'pg'])}")
        print(f"   - Bible: {len([e for e in self.entries if e['source'] == 'bible'])}")
        print(f"   - HathiTrust: {len([e for e in self.entries if e['source'] == 'htrc'])}")

if __name__ == '__main__':
    # Get base directory
    script_dir = Path(__file__).parent
    base_dir = script_dir.parent
    
    print(f"📁 Base directory: {base_dir}")
    
    builder = CatalogBuilder(base_dir)
    builder.build_catalog()