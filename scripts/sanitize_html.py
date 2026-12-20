"""Remove website scripts and attributes from archived public study pages."""
from html import escape
from html.parser import HTMLParser

class StudyHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.output = []
        self.skip = []

    def handle_starttag(self, tag, attrs):
        if tag in {'script', 'style', 'noscript', 'head'}:
            self.skip.append(tag)
            return
        if self.skip:
            return
        if tag in {'p', 'div', 'ol', 'ul', 'li', 'strong', 'em', 'br', 'h1', 'h2', 'h3', 'h4'}:
            start = dict(attrs).get('start') if tag == 'ol' else None
            attribute = f' start="{int(start)}"' if start and start.isdigit() else ''
            self.output.append(f'<{tag}{attribute}>')

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.pop()
            return
        if tag in {'p', 'div', 'ol', 'ul', 'li', 'strong', 'em', 'h1', 'h2', 'h3', 'h4'}:
            self.output.append(f'</{tag}>')

    def handle_data(self, data):
        if not self.skip:
            self.output.append(escape(data))

def sanitize_html(data: bytes) -> bytes:
    parser = StudyHTML()
    parser.feed(data.decode('utf-8'))
    return ('<!doctype html>\n' + ''.join(parser.output)).encode('utf-8')
