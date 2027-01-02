import { expect } from 'chai';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Flysh } from '../../src/class/Flysh';
import { InputMessage } from '../../src/class/io/InputMessage';

describe('HTTP pagination', function () {
    this.timeout(5000);

    let origin : string;
    const server = createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html');
        if (req.url === '/items/list?page=1') {
            res.write(`<nav>
                <a href="?page=2">2</a>
                <a href="next.html">3</a>
                <a href="../archive">4</a>
                <a href="/last">5</a>
                <a href="${origin}/absolute">6</a>
                <a href="//${req.headers.host}/shared">7</a>
            </nav>`);
        } else if (req.url === '/start') {
            res.write(`<base href="/other/"><nav>
                <a>Missing</a><a href="">Empty</a><a href="#top">Top</a>
                <a href="http://[">Invalid</a><a href="mailto:info@example.org">Contact</a>
                <a href="next">Next</a>
            </nav>`);
        }
        res.end(`<table><tr><td>${req.url}</td></tr></table>`);
    });

    before(async () => {
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    after(done => { server.close(done); });

    async function checkPages(paths : string[]) {
        const input = new InputMessage(origin, paths[0]);
        input.addPaginator('nav a', 'href');
        input.addFilterSelector('table tr td').addField('path', '', '', '');
        const { pageRecordList } = await new Flysh(input).run();
        expect(pageRecordList.map(page => page.URI)).to.deep.equal(paths.map(path => origin + path));
        expect(pageRecordList.map(page => page.recordList[0].get('path'))).to.deep.equal(paths);
    }

    it('resolves relative links against the current page and keeps absolute links', async () => {
        await checkPages(['/items/list?page=1', '/items/list?page=2', '/items/next.html',
            '/archive', '/last', '/absolute', '/shared']);
    });

    it('uses the document base and skips unusable links without losing later pages', async () => {
        await checkPages(['/start', '/other/next']);
    });
});
