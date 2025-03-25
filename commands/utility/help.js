const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Send by PMs the list of all available commands.'),

    aliases: ['h'],

    async execute(interactionOrMessage, args) {
        const isInteraction = interactionOrMessage.constructor.name === 'CommandInteraction';
        let user = interactionOrMessage.user;
        const channel = isInteraction ? interactionOrMessage.channel : interactionOrMessage.channel;

        if(!user) {
            user = interactionOrMessage.author;
        }

        if (isInteraction) {
            await interactionOrMessage.reply({ content: '📬', ephemeral: true });
        } else {
            await interactionOrMessage.reply('📬');
        }

        const excludedCommands = ['ping'];

        const commands = interactionOrMessage.client.commands;
        const commandList = commands
            .filter(command => !excludedCommands.includes(command.data.name))
            .map(command => ({
                name: `**/${command.data.name}${command.aliases ? `** (alias: ?${command.aliases.join(', ?')})` : ''}`,
                value: command.data.description || 'No description available yet.',
            }));

        const commandsPerPage = 10;
        const totalPages = Math.ceil(commandList.length / commandsPerPage);
        let currentPage = 0;

        const generateEmbed = (page) => {
            const start = page * commandsPerPage;
            const end = start + commandsPerPage;
            const pageCommands = commandList.slice(start, end);

            return new EmbedBuilder()
                .setTitle(`Command list:`)
                .setThumbnail('https://cdn.discordapp.com/attachments/1354178155379818687/1354178258060447875/essesslogo.png?ex=67e45848&is=67e306c8&hm=93e69ce4418ad82f9a8cda4e95d8bb67b071624c48ff7b25ec2c5aef40151539&')
                .addFields(pageCommands)
                .setColor('#F8CC2A')
                .setFooter({ text: `${page + 1}/${totalPages} - ${commandList.length} commands | If you have questions, feel free to DM noctalium` })
                .setTimestamp();
        };

        const buttons = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('prev')
                    .setEmoji('◀️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === 0),
                new ButtonBuilder()
                    .setCustomId('next')
                    .setEmoji('▶️')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(currentPage === totalPages - 1)
            );

        let embedMessage;
        try {
            embedMessage = await user.send({
                embeds: [generateEmbed(currentPage)],
                components: [buttons],
            });
        } catch (error) {
            console.error('Error while sending the message :', error);
            if (isInteraction) {
                await interactionOrMessage.followUp({ content: ':x: Unable to send a private message. Check your privacy settings.', ephemeral: true });
            } else {
                await channel.send(`<@${user.id}>, :x: Unable to send you a private message. Check your privacy settings.`);
            }
            return;
        }

        const collector = embedMessage.createMessageComponentCollector({
            filter: (interaction) => interaction.user.id === user.id,
            time: 180000,
        });

        collector.on('collect', async (interaction) => {
            if (interaction.customId === 'prev' && currentPage > 0) {
                currentPage--;
            } else if (interaction.customId === 'next' && currentPage < totalPages - 1) {
                currentPage++;
            }

            buttons.components[0].setDisabled(currentPage === 0);
            buttons.components[1].setDisabled(currentPage === totalPages - 1);

            await interaction.update({
                embeds: [generateEmbed(currentPage)],
                components: [buttons],
            });
        });

        collector.on('end', () => {
            buttons.components.forEach(button => button.setDisabled(true));
            embedMessage.edit({ components: [buttons] });
        });
    },
};