const fs = require('fs'); // [cite: 843]
const WebSocket = require('ws'); // [cite: 844]
const https = require('https'); // [cite: 845]
const express = require('express'); // [cite: 846]
const path = require('path'); // [cite: 834, 835]

const app = express(); // [cite: 836]

// Carregue os certificados SSL para o ambiente HTTPS seguro [cite: 838]
const options = {
    key: fs.readFileSync(path.join(__dirname, 'certs', 'ca.key')), // [cite: 851]
    cert: fs.readFileSync(path.join(__dirname, 'certs', 'ca.crt')) // [cite: 853]
}; // [cite: 855]

const server = https.createServer(options, app); // [cite: 857]
const wss = new WebSocket.Server({ server }); // [cite: 859]

// Função para gerar coordenadas com variação linear de poucos metros [cite: 866]
function generateCoordinates(baseLatitude, baseLongitude, meters) {
    const latitude = baseLatitude + (meters / 111111); // 1 grau de Latitude corresponde a aproximadamente 111111 metros 
    const longitude = baseLongitude; 
    return { latitude, longitude };
}

wss.on('connection', (socket) => {
    console.log("Conexão WebSocket estabelecida."); // [cite: 872]

    // Coordenadas iniciais base do teste (próximas ao Campus da UNIFOR)
    let baseLatitude = -3.7883435829539502; 
    let baseLongitude = -38.46293996223619;

    // Simula o envio de dados de localização ao longo do caminho a cada 5 segundos
    const intervalId = setInterval(() => {
        // Gera uma variação simulada de 10 metros no eixo da latitude [cite: 884]
        const locationData = generateCoordinates(baseLatitude, baseLongitude, 10);
        
        // Envia o objeto de localização formatado em String JSON para o cliente
        socket.send(JSON.stringify(locationData));
        console.log("Dados de localização simulados enviados:", locationData);

        // Atualiza as variáveis base com a nova posição para o próximo ciclo [cite: 888, 891]
        baseLatitude = locationData.latitude; 
        baseLongitude = locationData.longitude; 
    }, 5000); 


    socket.on('close', () => {
        console.log("Conexão WebSocket encerrada pelo cliente.");
        clearInterval(intervalId);
    });
});

app.get('/', (req, res) => {
    
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});


app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3001; 
server.listen(PORT, () => {
    console.log(`Servidor HTTPS rodando na porta ${PORT}`); 
});