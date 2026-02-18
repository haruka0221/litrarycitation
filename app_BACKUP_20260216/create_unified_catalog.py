#!/usr/bin/env python3
"""
統合カタログ生成スクリプト
Gutenbergカタログ + 聖書カタログ → unified_catalog.csv
"""

import csv
import re
from collections import defaultdict

# 聖書の書名マッピング（略称 → フルネーム）
BIBLE_BOOKS = {
    # 旧約聖書
    'GEN': 'Genesis',
    'EXO': 'Exodus',
    'LEV': 'Leviticus',
    'NUM': 'Numbers',
    'DEU': 'Deuteronomy',
    'JOS': 'Joshua',
    'JDG': 'Judges',
    'RUT': 'Ruth',
    '1SA': '1 Samuel',
    '2SA': '2 Samuel',
    '1KI': '1 Kings',
    '2KI': '2 Kings',
    '1CH': '1 Chronicles',
    '2CH': '2 Chronicles',
    'EZR': 'Ezra',
    'NEH': 'Nehemiah',
    'EST': 'Esther',
    'JOB': 'Job',
    'PSA': 'Psalms',
    'PRO': 'Proverbs',
    'ECC': 'Ecclesiastes',
    'SNG': 'Song of Solomon',
    'ISA': 'Isaiah',
    'JER': 'Jeremiah',
    'LAM': 'Lamentations',
    'EZK': 'Ezekiel',
    'DAN': 'Daniel',
    'HOS': 'Hosea',
    'JOL': 'Joel',
    'AMO': 'Amos',
    'OBA': 'Obadiah',
    'JON': 'Jonah',
    'MIC': 'Micah',
    'NAM': 'Nahum',
    'HAB': 'Habakkuk',
    'ZEP': 'Zephaniah',
    'HAG': 'Haggai',
    'ZEC': 'Zechariah',
    'MAL': 'Malachi',
    
    # 新約聖書
    'MAT': 'Matthew',
    'MRK': 'Mark',
    'LUK': 'Luke',
    'JHN': 'John',
    'ACT': 'Acts',
    'ROM': 'Romans',
    '1CO': '1 Corinthians',
    '2CO': '2 Corinthians',
    'GAL': 'Galatians',
    'EPH': 'Ephesians',
    'PHP': 'Philippians',
    'COL': 'Colossians',
    '1TH': '1 Thessalonians',
    '2TH': '2 Thessalonians',
    '1TI': '1 Timothy',
    '2TI': '2 Timothy',
    'TIT': 'Titus',
    'PHM': 'Philemon',
    'HEB': 'Hebrews',
    'JAS': 'James',
    '1PE': '1 Peter',
    '2PE': '2 Peter',
    '1JN': '1 John',
    '2JN': '2 John',
    '3JN': '3 John',
    'JUD': 'Jude',
    'REV': 'Revelation',
    
    # 外典・続編
    'TOB': 'Tobit',
    'JDT': 'Judith',
    'ESG': 'Esther (Greek)',
    'WIS': 'Wisdom of Solomon',
    'SIR': 'Sirach',
    'BAR': 'Baruch',
    'LJE': 'Letter of Jeremiah',
    'S3Y': 'Song of the Three Young Men',
    'SUS': 'Susanna',
    'BEL': 'Bel and the Dragon',
    '1MA': '1 Maccabees',
    '2MA': '2 Maccabees',
    '3MA': '3 Maccabees',
    '4MA': '4 Maccabees',
    '1ES': '1 Esdras',
    '2ES': '2 Esdras',
    'MAN': 'Prayer of Manasseh',
    'PS2': 'Psalm 151',
    'ODA': 'Odes',
    'PSS': 'Psalms of Solomon',
    'EZA': 'Ezra Apocalypse',
    'ENO': 'Enoch',
    'JUB': 'Jubilees',
}

def extract_bible_books_from_vref(vref_path):
    """vref.txtから聖書の書名と章節数を抽出"""
    book_info = defaultdict(lambda: {'chapters': set(), 'verses': 0})
    
    with open(vref_path, 'r', encoding='utf-8') as f:
        for line in f:
            match = re.match(r'([A-Z0-9]+)\s+(\d+):(\d+)', line.strip())
            if match:
                book, chapter, verse = match.groups()
                book_info[book]['chapters'].add(int(chapter))
                book_info[book]['verses'] += 1
    
    # 章数を計算
    for book in book_info:
        book_info[book]['chapters'] = len(book_info[book]['chapters'])
    
    return book_info

def create_unified_catalog(pg_catalog_path, vref_path, output_path):
    """統合カタログを作成"""
    
    print("📖 Gutenbergカタログを読み込み中...")
    
    # Gutenbergカタログを読み込み
    gutenberg_entries = []
    with open(pg_catalog_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            row['Source'] = 'gutenberg'
            gutenberg_entries.append(row)
    
    print(f"✅ Gutenberg作品: {len(gutenberg_entries):,}件")
    
    # 聖書情報を抽出
    print("\n📖 聖書情報を抽出中...")
    book_info = extract_bible_books_from_vref(vref_path)
    
    # 聖書エントリを作成
    bible_entries = []
    bible_id_start = 100000  # Gutenberg IDと重複しない大きな数字
    
    for abbr, info in sorted(book_info.items()):
        full_name = BIBLE_BOOKS.get(abbr, abbr)
        
        entry = {
            'Text#': f'BIBLE_{abbr}',
            'Type': 'Bible',
            'Issued': '0000-01-01',
            'Title': f'{full_name} (Bible)',
            'Language': 'en,la,grc',  # 複数言語版対応
            'Authors': 'Various',
            'Subjects': f'Bible; {full_name}; Scripture; Religious Text',
            'LoCC': 'BS',  # 議会図書館分類: Bible
            'Bookshelves': 'Bible; Religious Texts; Category: Religion & Spirituality',
            'Source': 'bible',
            'BibleBook': abbr,
            'Chapters': info['chapters'],
            'Verses': info['verses']
        }
        
        bible_entries.append(entry)
    
    print(f"✅ 聖書の書: {len(bible_entries)}巻")
    
    # 統合カタログを書き込み
    print(f"\n📝 統合カタログを作成中: {output_path}")
    
    # すべてのフィールドを収集
    all_fields = set()
    for entry in gutenberg_entries + bible_entries:
        all_fields.update(entry.keys())
    
    # フィールドを並べ替え（Sourceを最後に）
    fieldnames = ['Text#', 'Type', 'Issued', 'Title', 'Language', 'Authors', 'Subjects', 'LoCC', 'Bookshelves']
    additional_fields = sorted(all_fields - set(fieldnames))
    fieldnames.extend(additional_fields)
    
    with open(output_path, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        
        # Gutenbergエントリを書き込み
        for entry in gutenberg_entries:
            writer.writerow(entry)
        
        # 聖書エントリを書き込み
        for entry in bible_entries:
            writer.writerow(entry)
    
    print(f"✅ 統合カタログ作成完了!")
    print(f"   総エントリ数: {len(gutenberg_entries) + len(bible_entries):,}件")
    print(f"   - Gutenberg: {len(gutenberg_entries):,}件")
    print(f"   - Bible: {len(bible_entries)}巻")

if __name__ == '__main__':
    import sys
    
    if len(sys.argv) != 4:
        print("Usage: python3 create_unified_catalog.py <pg_catalog.csv> <vref.txt> <output.csv>")
        sys.exit(1)
    
    pg_catalog_path = sys.argv[1]
    vref_path = sys.argv[2]
    output_path = sys.argv[3]
    
    create_unified_catalog(pg_catalog_path, vref_path, output_path)
