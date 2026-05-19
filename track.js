const fs = require('fs');
const WebSocket = require('ws');
const https = require('https');
const SerialPort = require('serialport');
const express = require('express');
const path = require('path');
const { exec } = require('child_process');

const app = express();

// Definição e configuração dos pinos GPIO da UART4 (P9.11 e P9.13)
const pinsToConfigure = [
    { pin: 'P9.11', mode: 'uart' },
    { pin: 'P9.13', mode: 'uart' }
];

function executeCommand(command) {
    return new Promise((resolve, reject) => {
        exec(command, (error, stdout, stderr) => {
            if (error) {
                reject(error);
            } else {
                resolve(stdout);
            }
        });
    });
}

function configurePins() {
    for (const pinInfo of pinsToConfigure) {
        const cmd = `config-pin ${pinInfo.pin} ${pinInfo.mode}`;
        executeCommand(cmd)
            .then(() => {
                console.log(`Pino ${pinInfo.pin} configurado para modo ${pinInfo.mode}.`);
            })
            .catch((error) => {
                console.error(`Erro ao configurar o pino ${pinInfo.pin}:`, error);
            });
    }
}

// Configuração dos certificados SSL para o Servidor HTTPS
const options = {
    key: fs.readFileSync(path.join(__dirname, 'certs', 'ca.key')),
    cert: fs.readFileSync(path.join(__dirname, 'certs', 'ca.crt'))
};

const server = https.createServer(options, app);
const wss = new WebSocket.Server({ server });

// Configuração da porta serial para o módulo GPS GY-GPS6MV2
const serialPort = new SerialPort('/dev/ttyO4', { baudRate: 9600 });

// Inicializa a configuração dos pinos físicos
configurePins();

let lastSentLocation = null; // Armazena a última localização enviada para evitar repetições redundantes

wss.on('connection', (socket) => {
    console.log('Conexão WebSocket estabelecida.');

    // Leitura dos dados seriais em tempo real enviados pelo GPS
    serialPort.on('data', (data) => {
        const serialData = data.toString().trim();
        console.log('Dados da porta serial em tempo real:', serialData);

        // Quebra os dados para decodificar a sentença GNRMC
        const fields = serialData.split(',');

        // Verifica se é uma sentença de GPS válida (NMEA GNRMC)
        if (fields[0] === '$GNRMC' && fields.length >= 7) {
            const latitude = fields[3];
            const latitudeDirection = fields[4];
            const longitude = fields[5];
            const longitudeDirection = fields[6];

            if (latitude && latitudeDirection && longitude && longitudeDirection) {
                // Conversão das coordenadas NMEA para formato Decimal
                let latitudeDecimal = parseFloat(latitude.slice(0, 2)) + parseFloat(latitude.slice(2)) / 60;
                if (latitudeDirection === 'S') latitudeDecimal = -latitudeDecimal;

                let longitudeDecimal = parseFloat(longitude.slice(0, 3)) + parseFloat(longitude.slice(3)) / 60;
                if (longitudeDirection === 'W') longitudeDecimal = -longitudeDecimal;

                const locationData = {
                    latitude: latitudeDecimal,
                    longitude: longitudeDecimal
                };

                console.log('Dados de localização decodificados:', locationData);

                // Envia os dados via WebSocket apenas se a localização atual for diferente da última enviada
                if (!lastSentLocation || 
                    lastSentLocation.latitude !== locationData.latitude || 
                    lastSentLocation.longitude !== locationData.longitude) {
                    
                    socket.send(JSON.stringify(locationData));
                    console.log('Dados de localização enviados via WebSocket:', locationData);
                    lastSentLocation = locationData;
                }
            }
        }
    });
});

// Serve o arquivo index.html na rota raiz
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Utiliza o diretório 'public' para servir os recursos estáticos adicionais
app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3001;
server.listen(PORT, () => {
    console.log(`Servidor HTTPS rodando na porta ${PORT}`);
});